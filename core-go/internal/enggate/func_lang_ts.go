package enggate

func collectTSFunOpeners(src string) map[int]funcPending {
	openers := make(map[int]funcPending)
	line, depth := 1, 0
	for i := 0; i < len(src); i++ {
		switch src[i] {
		case '\n':
			line++
		case '{':
			depth++
		case '}':
			if depth > 0 {
				depth--
			}
		default:
			if depth != 0 {
				continue
			}
			if name, bracePos, ok := tryMatchTSDecl(src, i); ok {
				openers[bracePos] = funcPending{name: name, startLine: line}
			}
		}
	}
	return openers
}

func tryMatchTSDecl(src string, i int) (string, int, bool) {
	if isWordAt(src, i, "function") {
		return parseTSFunctionDecl(src, i+8)
	}
	if isWordAt(src, i, "const") {
		return parseTSArrowDecl(src, i+5)
	}
	if isWordAt(src, i, "let") {
		return parseTSArrowDecl(src, i+3)
	}
	return "", 0, false
}

func parseTSFunctionDecl(src string, pos int) (string, int, bool) {
	pos = skipWS(src, pos)
	name, pos := readIdent(src, pos)
	if name == "" {
		return "", 0, false
	}
	pos = skipWS(src, pos)
	if pos < len(src) && src[pos] == '<' {
		next, ok := balanceDelimiter(src, pos, '<', '>')
		if !ok {
			return "", 0, false
		}
		pos = skipWS(src, next)
	}
	if pos >= len(src) || src[pos] != '(' {
		return "", 0, false
	}
	afterParams, ok := balanceDelimiter(src, pos, '(', ')')
	if !ok {
		return "", 0, false
	}
	return findTSBodyBrace(src, afterParams, name)
}

func parseTSArrowDecl(src string, pos int) (string, int, bool) {
	pos = skipWS(src, pos)
	name, pos := readIdent(src, pos)
	if name == "" {
		return "", 0, false
	}
	eqPos := findAssignAfterType(src, pos)
	if eqPos < 0 {
		return "", 0, false
	}
	pos = skipWS(src, eqPos+1)
	if isWordAt(src, pos, "async") {
		pos = skipWS(src, pos+5)
	}
	afterParams, ok := skipTSArrowParams(src, pos)
	if !ok {
		return "", 0, false
	}
	return findTSArrowBodyBrace(src, afterParams, name)
}

func skipTSArrowParams(src string, pos int) (int, bool) {
	if pos >= len(src) {
		return 0, false
	}
	if src[pos] == '(' {
		return balanceDelimiter(src, pos, '(', ')')
	}
	arg, next := readIdent(src, pos)
	return next, arg != ""
}

func findAssignAfterType(src string, pos int) int {
	angle, paren, brace := 0, 0, 0
	for pos < len(src) {
		b := src[pos]
		angle, paren, brace = stepBracketCounters(b, angle, paren, brace)
		if b == ';' {
			return -1
		}
		if b == '=' && angle == 0 && paren == 0 && brace == 0 {
			if pos+1 < len(src) && src[pos+1] == '>' {
				return -1
			}
			return pos
		}
		pos++
	}
	return -1
}

func stepBracketCounters(b byte, angle, paren, brace int) (int, int, int) {
	switch b {
	case '<':
		return angle + 1, paren, brace
	case '>':
		return maxInt(0, angle-1), paren, brace
	case '(':
		return angle, paren + 1, brace
	case ')':
		return angle, maxInt(0, paren-1), brace
	case '{':
		return angle, paren, brace + 1
	case '}':
		return angle, paren, maxInt(0, brace-1)
	default:
		return angle, paren, brace
	}
}

func maxInt(a, b int) int {
	if a > b {
		return a
	}
	return b
}

func findTSBodyBrace(src string, pos int, name string) (string, int, bool) {
	paren, angle := 0, 0
	for pos < len(src) {
		b := src[pos]
		if b == '(' {
			paren++
		} else if b == ')' && paren > 0 {
			paren--
		} else if b == '<' {
			angle++
		} else if b == '>' && angle > 0 {
			angle--
		} else if paren == 0 && angle == 0 && (b == ';' || b == '=') {
			return "", 0, false
		} else if b == '{' && paren == 0 && angle == 0 {
			return name, pos, true
		}
		pos++
	}
	return "", 0, false
}

func findTSArrowBodyBrace(src string, pos int, name string) (string, int, bool) {
	paren, brace := 0, 0
	for pos < len(src) {
		b := src[pos]
		if b == '(' {
			paren++
		} else if b == ')' && paren > 0 {
			paren--
		} else if b == '{' {
			brace++
		} else if b == '}' && brace > 0 {
			brace--
		} else if b == ';' && paren == 0 && brace == 0 {
			return "", 0, false
		} else if b == '=' && pos+1 < len(src) && src[pos+1] == '>' && paren == 0 && brace == 0 {
			after := skipWS(src, pos+2)
			if after < len(src) && src[after] == '{' {
				return name, after, true
			}
			return "", 0, false
		}
		pos++
	}
	return "", 0, false
}
