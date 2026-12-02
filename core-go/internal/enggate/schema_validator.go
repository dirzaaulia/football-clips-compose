package enggate

import (
	"fmt"
	"math"
	"net/url"
	"reflect"
	"sort"
	"strings"
	"time"
	"unicode/utf8"
)

// ValidateJSONAgainstSchema validates an unmarshaled JSON value against a Draft 2020-12 schema subset.
func ValidateJSONAgainstSchema(doc any, schema map[string]any) []string {
	return validateNode("$", doc, schema, schema)
}

func validateNode(path string, val any, node, root map[string]any) []string {
	resolved, refErr := resolveSchemaRef(node, root)
	if refErr != "" {
		return []string{fmt.Sprintf("%s: %s", path, refErr)}
	}
	if !matchesSchemaType(val, resolved["type"]) {
		return []string{fmt.Sprintf("%s: expected type %v, got %T", path, resolved["type"], val)}
	}
	var errs []string
	if !matchesEnum(val, resolved["enum"]) {
		errs = append(errs, fmt.Sprintf("%s: value %v is not in enum %v", path, val, resolved["enum"]))
	}
	switch typed := val.(type) {
	case string:
		errs = append(errs, validateString(path, typed, resolved)...)
	case float64, int, int64:
		if num, ok := asFloat64(typed); ok {
			errs = append(errs, validateNumber(path, num, resolved)...)
		}
	case map[string]any:
		errs = append(errs, validateObject(path, typed, resolved, root)...)
	case []any:
		errs = append(errs, validateArray(path, typed, resolved, root)...)
	}
	return errs
}

func resolveSchemaRef(node, root map[string]any) (map[string]any, string) {
	current := node
	for depth := 0; depth < 8; depth++ {
		rawRef, hasRef := current["$ref"].(string)
		if !hasRef {
			return current, ""
		}
		target, ok := lookupLocalRef(rawRef, root)
		if !ok {
			return nil, fmt.Sprintf("unresolved $ref %q", rawRef)
		}
		current = target
	}
	return nil, "cyclic or overly deep $ref"
}

func lookupLocalRef(ref string, root map[string]any) (map[string]any, bool) {
	for _, container := range []string{"$defs", "definitions"} {
		prefix := "#/" + container + "/"
		if !strings.HasPrefix(ref, prefix) {
			continue
		}
		defs, ok := root[container].(map[string]any)
		if !ok {
			return nil, false
		}
		target, exists := defs[strings.TrimPrefix(ref, prefix)].(map[string]any)
		return target, exists
	}
	return nil, false
}

func matchesSchemaType(val, rawType any) bool {
	if rawType == nil {
		return true
	}
	if s, ok := rawType.(string); ok {
		return isJSONType(val, s)
	}
	if items, ok := rawType.([]any); ok {
		for _, item := range items {
			if s, isStr := item.(string); isStr && isJSONType(val, s) {
				return true
			}
		}
		return false
	}
	return true
}

func isJSONType(val any, t string) bool {
	switch t {
	case "null":
		return val == nil
	case "string":
		_, ok := val.(string)
		return ok
	case "boolean":
		_, ok := val.(bool)
		return ok
	case "object":
		_, ok := val.(map[string]any)
		return ok
	case "array":
		_, ok := val.([]any)
		return ok
	case "number":
		_, ok := asFloat64(val)
		return ok
	case "integer":
		f, ok := asFloat64(val)
		return ok && !math.IsNaN(f) && !math.IsInf(f, 0) && math.Trunc(f) == f
	default:
		return true
	}
}

func asFloat64(val any) (float64, bool) {
	switch v := val.(type) {
	case float64:
		return v, true
	case int:
		return float64(v), true
	case int64:
		return float64(v), true
	default:
		return 0, false
	}
}

func matchesEnum(val, rawEnum any) bool {
	items, ok := rawEnum.([]any)
	if !ok {
		return true
	}
	vf, vIsNum := asFloat64(val)
	for _, candidate := range items {
		if cf, cIsNum := asFloat64(candidate); vIsNum && cIsNum && vf == cf {
			return true
		}
		if reflect.DeepEqual(val, candidate) {
			return true
		}
	}
	return false
}

func validateString(path, s string, node map[string]any) []string {
	var errs []string
	length := utf8.RuneCountInString(s)
	if minLen, ok := asFloat64(node["minLength"]); ok && float64(length) < minLen {
		errs = append(errs, fmt.Sprintf("%s: length %d < minLength %.0f", path, length, minLen))
	}
	if maxLen, ok := asFloat64(node["maxLength"]); ok && float64(length) > maxLen {
		errs = append(errs, fmt.Sprintf("%s: length %d > maxLength %.0f", path, length, maxLen))
	}
	if format, ok := node["format"].(string); ok {
		if fmtErr := validateStringFormat(path, s, format); fmtErr != "" {
			errs = append(errs, fmtErr)
		}
	}
	return errs
}

func validateStringFormat(path, s, format string) string {
	switch format {
	case "date-time":
		if _, err := time.Parse(time.RFC3339Nano, s); err != nil {
			if _, err2 := time.Parse(time.RFC3339, s); err2 != nil {
				return fmt.Sprintf("%s: invalid RFC3339 date-time %q", path, s)
			}
		}
	case "uri":
		u, err := url.ParseRequestURI(s)
		if err != nil || u.Scheme == "" || u.Host == "" {
			return fmt.Sprintf("%s: invalid URI %q", path, s)
		}
	}
	return ""
}

func validateNumber(path string, n float64, node map[string]any) []string {
	var errs []string
	if minVal, ok := asFloat64(node["minimum"]); ok && n < minVal {
		errs = append(errs, fmt.Sprintf("%s: value %v < minimum %v", path, n, minVal))
	}
	if maxVal, ok := asFloat64(node["maximum"]); ok && n > maxVal {
		errs = append(errs, fmt.Sprintf("%s: value %v > maximum %v", path, n, maxVal))
	}
	return errs
}

func validateObject(path string, obj, node, root map[string]any) []string {
	var errs []string
	if reqRaw, ok := node["required"].([]any); ok {
		for _, item := range reqRaw {
			if key, isStr := item.(string); isStr {
				if _, present := obj[key]; !present {
					errs = append(errs, fmt.Sprintf("%s.%s: missing required property", path, key))
				}
			}
		}
	}
	props, _ := node["properties"].(map[string]any)
	addRaw, hasAdd := node["additionalProperties"]
	for _, k := range sortedMapKeys(obj) {
		childPath := path + "." + k
		if propSchema, defined := props[k].(map[string]any); defined {
			errs = append(errs, validateNode(childPath, obj[k], propSchema, root)...)
		} else if hasAdd {
			if allow, isBool := addRaw.(bool); isBool && !allow {
				errs = append(errs, fmt.Sprintf("%s: additional property not allowed", childPath))
			} else if sub, isMap := addRaw.(map[string]any); isMap {
				errs = append(errs, validateNode(childPath, obj[k], sub, root)...)
			}
		}
	}
	return errs
}

func sortedMapKeys(m map[string]any) []string {
	keys := make([]string, 0, len(m))
	for k := range m {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	return keys
}

func validateArray(path string, arr []any, node, root map[string]any) []string {
	itemSchema, ok := node["items"].(map[string]any)
	if !ok {
		return nil
	}
	var errs []string
	for idx, elem := range arr {
		errs = append(errs, validateNode(fmt.Sprintf("%s[%d]", path, idx), elem, itemSchema, root)...)
	}
	return errs
}
