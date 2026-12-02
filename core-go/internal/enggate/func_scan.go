package enggate

import (
	"fmt"
	"go/ast"
	"go/parser"
	"go/token"
	"path/filepath"
	"strings"
)

type funcMetric struct {
	Name      string
	StartLine int
	EndLine   int
	Lines     int
}

type funcPending struct {
	name      string
	startLine int
}

// ScanFunctions extracts named function line spans from Go, Kotlin, and TypeScript sources.
func ScanFunctions(rel, content string) ([]funcMetric, error) {
	switch strings.ToLower(filepath.Ext(rel)) {
	case ".go":
		return scanGoFunctions(rel, content)
	case ".kt":
		masked := maskNonCode(content, true)
		openers := collectKotlinFunOpeners(masked)
		return extractBracketMetrics(masked, openers), nil
	case ".ts", ".tsx":
		masked := maskNonCode(content, false)
		openers := collectTSFunOpeners(masked)
		return extractBracketMetrics(masked, openers), nil
	default:
		return nil, nil
	}
}

func scanGoFunctions(rel, content string) ([]funcMetric, error) {
	fset := token.NewFileSet()
	file, err := parser.ParseFile(fset, rel, content, parser.SkipObjectResolution)
	if err != nil {
		return nil, fmt.Errorf("parse go %s: %w", rel, err)
	}

	var out []funcMetric
	for _, decl := range file.Decls {
		fn, ok := decl.(*ast.FuncDecl)
		if !ok || fn.Body == nil {
			continue
		}
		start := fset.Position(fn.Pos()).Line
		end := fset.Position(fn.Body.Rbrace).Line
		name := fn.Name.Name
		if fn.Recv != nil && len(fn.Recv.List) > 0 {
			if recv := goReceiverName(fn.Recv.List[0].Type); recv != "" {
				name = recv + "." + name
			}
		}
		out = append(out, funcMetric{Name: name, StartLine: start, EndLine: end, Lines: end - start + 1})
	}
	return out, nil
}

func goReceiverName(expr ast.Expr) string {
	switch t := expr.(type) {
	case *ast.StarExpr:
		return goReceiverName(t.X)
	case *ast.Ident:
		return t.Name
	case *ast.IndexExpr:
		return goReceiverName(t.X)
	case *ast.IndexListExpr:
		return goReceiverName(t.X)
	default:
		return ""
	}
}

func extractBracketMetrics(masked string, openers map[int]funcPending) []funcMetric {
	if len(openers) == 0 {
		return nil
	}
	var out []funcMetric
	var stack []funcPending
	line := 1
	for i := 0; i < len(masked); i++ {
		switch masked[i] {
		case '\n':
			line++
		case '{':
			stack = append(stack, openers[i])
		case '}':
			if len(stack) == 0 {
				continue
			}
			top := stack[len(stack)-1]
			stack = stack[:len(stack)-1]
			if top.name != "" {
				out = append(out, funcMetric{
					Name: top.name, StartLine: top.startLine, EndLine: line, Lines: line - top.startLine + 1,
				})
			}
		}
	}
	return out
}

func maskNonCode(src string, isKotlin bool) string {
	out := make([]byte, len(src))
	lastSig := -1
	for i := 0; i < len(src); {
		b := src[i]
		if step, handled := maskCommentOrRegex(src, out, i, lastSig, isKotlin); handled {
			i = step
			continue
		}
		if b == '"' || b == '\'' || (!isKotlin && b == '`') {
			i = maskQuotedLiteral(src, out, i, isKotlin)
			lastSig = -1
			continue
		}
		out[i] = b
		if b != ' ' && b != '\t' && b != '\r' && b != '\n' {
			lastSig = i
		}
		i++
	}
	return string(out)
}

func maskCommentOrRegex(src string, out []byte, i, lastSig int, isKotlin bool) (int, bool) {
	if src[i] != '/' || i+1 >= len(src) {
		return i, false
	}
	if src[i+1] == '/' {
		return maskLineComment(src, out, i), true
	}
	if src[i+1] == '*' {
		return maskBlockComment(src, out, i, isKotlin), true
	}
	if !isKotlin && isTSRegexPrefix(src, lastSig) {
		if next, ok := tryMaskRegex(src, out, i); ok {
			return next, true
		}
	}
	return i, false
}

func maskLineComment(src string, out []byte, i int) int {
	for i < len(src) && src[i] != '\n' {
		out[i] = ' '
		i++
	}
	return i
}

func maskBlockComment(src string, out []byte, i int, isKotlin bool) int {
	depth := 1
	maskPairSpaces(out, i)
	i += 2
	for i < len(src) && depth > 0 {
		if isKotlin && i+1 < len(src) && src[i] == '/' && src[i+1] == '*' {
			depth++
			maskPairSpaces(out, i)
			i += 2
			continue
		}
		if i+1 < len(src) && src[i] == '*' && src[i+1] == '/' {
			depth--
			maskPairSpaces(out, i)
			i += 2
			continue
		}
		out[i] = maskedWhitespaceByte(src[i])
		i++
	}
	return i
}

func maskPairSpaces(out []byte, i int) {
	out[i] = ' '
	out[i+1] = ' '
}

func maskedWhitespaceByte(b byte) byte {
	if b == '\n' {
		return '\n'
	}
	return ' '
}
