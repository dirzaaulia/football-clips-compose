package enggate

func collectKotlinFunOpeners(src string) map[int]funcPending {
	openers := make(map[int]funcPending)
	line := 1
	for i := 0; i < len(src); i++ {
		if src[i] == '\n' {
			line++
			continue
		}
		if !isWordAt(src, i, "fun") || (i > 0 && src[i-1] == '.') {
			continue
		}
		if name, bracePos, ok := parseKotlinFunHeader(src, i+3); ok {
			openers[bracePos] = funcPending{name: name, startLine: line}
		}
	}
	return openers
}

func parseKotlinFunHeader(src string, pos int) (string, int, bool) {
	pos = skipWS(src, pos)
	if pos < len(src) && src[pos] == '<' {
		next, ok := balanceDelimiter(src, pos, '<', '>')
		if !ok {
			return "", 0, false
		}
		pos = skipWS(src, next)
	}
	name, next := readDottedIdent(src, pos)
	if name == "" {
		return "", 0, false
	}
	pos = skipWS(src, next)
	if pos >= len(src) || src[pos] != '(' {
		return "", 0, false
	}
	afterParams, ok := balanceDelimiter(src, pos, '(', ')')
	if !ok {
		return "", 0, false
	}
	return findKotlinBodyBrace(src, afterParams, name)
}

func findKotlinBodyBrace(src string, pos int, name string) (string, int, bool) {
	parenDepth := 0
	for pos < len(src) {
		switch src[pos] {
		case '(':
			parenDepth++
		case ')':
			if parenDepth > 0 {
				parenDepth--
			}
		case '=', ';', '}':
			if parenDepth == 0 {
				return "", 0, false
			}
		case '{':
			if parenDepth == 0 {
				return name, pos, true
			}
		}
		pos++
	}
	return "", 0, false
}

func isWordAt(src string, pos int, word string) bool {
	if pos+len(word) > len(src) || src[pos:pos+len(word)] != word {
		return false
	}
	if pos > 0 && isIdentContinue(src[pos-1]) {
		return false
	}
	after := pos + len(word)
	return after >= len(src) || !isIdentContinue(src[after])
}

func skipWS(src string, pos int) int {
	for pos < len(src) && (src[pos] == ' ' || src[pos] == '\t' || src[pos] == '\r' || src[pos] == '\n') {
		pos++
	}
	return pos
}

func readIdent(src string, pos int) (string, int) {
	if pos >= len(src) || !isIdentStart(src[pos]) {
		return "", pos
	}
	end := pos + 1
	for end < len(src) && isIdentContinue(src[end]) {
		end++
	}
	return src[pos:end], end
}

func readDottedIdent(src string, pos int) (string, int) {
	name, end := readIdent(src, pos)
	if name == "" {
		return "", pos
	}
	for end+1 < len(src) && src[end] == '.' {
		next, nextEnd := readIdent(src, end+1)
		if next == "" {
			break
		}
		name += "." + next
		end = nextEnd
	}
	return name, end
}

func balanceDelimiter(src string, pos int, open, close byte) (int, bool) {
	if pos >= len(src) || src[pos] != open {
		return pos, false
	}
	depth := 1
	i := pos + 1
	for i < len(src) && depth > 0 {
		if src[i] == open {
			depth++
		} else if src[i] == close {
			depth--
		}
		i++
	}
	return i, depth == 0
}

func isIdentStart(b byte) bool {
	return (b >= 'a' && b <= 'z') || (b >= 'A' && b <= 'Z') || b == '_' || b == '$'
}

func isIdentContinue(b byte) bool {
	return isIdentStart(b) || (b >= '0' && b <= '9')
}
