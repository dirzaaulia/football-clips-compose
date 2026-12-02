package enggate

import "strings"

func isTSRegexPrefix(src string, lastSig int) bool {
	if lastSig < 0 {
		return true
	}
	b := src[lastSig]
	if strings.ContainsRune("=([,:;!&|^~+-*%<>?{", rune(b)) || b == '}' {
		return true
	}
	if !isIdentContinue(b) {
		return false
	}
	start := lastSig
	for start > 0 && isIdentContinue(src[start-1]) {
		start--
	}
	switch src[start : lastSig+1] {
	case "return", "case", "throw", "await", "typeof", "yield", "in", "of", "delete", "void", "else":
		return true
	default:
		return false
	}
}

func tryMaskRegex(src string, out []byte, start int) (int, bool) {
	inClass := false
	for i := start + 1; i < len(src); i++ {
		b := src[i]
		if b == '\n' {
			return start, false
		}
		if b == '\\' {
			i++
			continue
		}
		if b == '[' {
			inClass = true
		} else if b == ']' {
			inClass = false
		} else if b == '/' && !inClass {
			for k := start; k <= i; k++ {
				out[k] = ' '
			}
			return i + 1, true
		}
	}
	return start, false
}

func maskQuotedLiteral(src string, out []byte, start int, isKotlin bool) int {
	quote := src[start]
	if isKotlin && quote == '"' && start+2 < len(src) && src[start:start+3] == `"""` {
		return maskTripleString(src, out, start)
	}
	out[start] = ' '
	i := start + 1
	for i < len(src) {
		b := src[i]
		if b == '\\' && i+1 < len(src) {
			out[i] = ' '
			out[i+1] = maskedWhitespaceByte(src[i+1])
			i += 2
			continue
		}
		if ((isKotlin && quote == '"') || (!isKotlin && quote == '`')) && b == '$' && i+1 < len(src) && src[i+1] == '{' {
			i = maskInterpExpr(src, out, i, isKotlin)
			continue
		}
		out[i] = maskedWhitespaceByte(b)
		i++
		if b == quote || (b == '\n' && quote != '`') {
			return i
		}
	}
	return i
}

func maskTripleString(src string, out []byte, start int) int {
	out[start], out[start+1], out[start+2] = ' ', ' ', ' '
	i := start + 3
	for i < len(src) {
		if src[i] == '$' && i+1 < len(src) && src[i+1] == '{' {
			i = maskInterpExpr(src, out, i, true)
			continue
		}
		if i+2 < len(src) && src[i:i+3] == `"""` {
			out[i], out[i+1], out[i+2] = ' ', ' ', ' '
			return i + 3
		}
		out[i] = maskedWhitespaceByte(src[i])
		i++
	}
	return i
}

func maskInterpExpr(src string, out []byte, start int, isKotlin bool) int {
	out[start], out[start+1] = ' ', ' '
	depth := 1
	i := start + 2
	for i < len(src) && depth > 0 {
		b := src[i]
		if b == '"' || b == '\'' || (!isKotlin && b == '`') {
			i = maskQuotedLiteral(src, out, i, isKotlin)
			continue
		}
		out[i] = maskedWhitespaceByte(b)
		if b == '{' {
			depth++
		} else if b == '}' {
			depth--
		}
		i++
	}
	return i
}
