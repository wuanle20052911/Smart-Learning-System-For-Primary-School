"""Chuẩn hoá văn bản tiếng Việt cho TTS (số, ngày, tiền, đơn vị, viết tắt, markdown, emoji)."""
import re

DIGITS = ["không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"]

ABBR = {
    "TP.HCM": "thành phố Hồ Chí Minh", "TPHCM": "thành phố Hồ Chí Minh", "TP.": "thành phố ",
    "UBND": "uỷ ban nhân dân", "THPT": "trung học phổ thông", "THCS": "trung học cơ sở",
    "ĐH": "đại học", "GS.": "giáo sư ", "TS.": "tiến sĩ ", "ThS.": "thạc sĩ ",
    "AI": "ây ai", "API": "ây pi ai", "TTS": "ti ti ét", "CEO": "xi i ô", "OK": "ô kê",
    "vs": "versus", "&": " và ",
}

UNITS = {
    "km": "ki lô mét", "m": "mét", "cm": "xen ti mét", "mm": "mi li mét",
    "kg": "ki lô gam", "g": "gam", "mg": "mi li gam", "l": "lít", "ml": "mi li lít",
    "%": "phần trăm", "°C": "độ xê", "°F": "độ ép", "GB": "ghi ga bai", "MB": "mê ga bai",
    "KB": "ki lô bai", "TB": "tê ra bai", "kW": "ki lô oát", "W": "oát", "h": "giờ",
}

CURRENCY = {"đ": "đồng", "VND": "đồng", "VNĐ": "đồng", "₫": "đồng", "USD": "đô la Mỹ", "$": "đô la"}


def _read_triple(n: int, full: bool) -> str:
    h, t, u = n // 100, (n // 10) % 10, n % 10
    out = []
    if h or full:
        out.append(f"{DIGITS[h]} trăm")
    if t == 0:
        if u and (h or full):
            out.append("lẻ")
    elif t == 1:
        out.append("mười")
    else:
        out.append(f"{DIGITS[t]} mươi")
    if u:
        if t >= 2 and u == 1:
            out.append("mốt")
        elif t >= 1 and u == 5:
            out.append("lăm")
        else:
            out.append(DIGITS[u])
    return " ".join(out)


def number_to_words(num: int) -> str:
    if num == 0:
        return "không"
    if num < 0:
        return "âm " + number_to_words(-num)
    scales = ["", "nghìn", "triệu", "tỷ"]
    groups = []
    while num:
        groups.append(num % 1000)
        num //= 1000
    parts = []
    for i in range(len(groups) - 1, -1, -1):
        g = groups[i]
        if g == 0:
            continue
        # nhóm sau nhóm đầu luôn đọc đủ "không trăm"
        full = i != len(groups) - 1 and any(groups[j] for j in range(len(groups) - 1, i, -1))
        s = _read_triple(g, full)
        scale = scales[i % 4] if i < 4 else scales[3] + " " + scales[(i - 3) % 4]
        parts.append((s + " " + scale).strip())
    return " ".join(parts)


def _num_token(s: str) -> str:
    """'1.234.567' hoặc '3,14' -> chữ."""
    if re.fullmatch(r"\d{1,3}(\.\d{3})+", s):
        return number_to_words(int(s.replace(".", "")))
    if "," in s:
        a, b = s.split(",", 1)
        a = a.replace(".", "")
        return number_to_words(int(a)) + " phẩy " + " ".join(DIGITS[int(c)] for c in b if c.isdigit())
    if "." in s and re.fullmatch(r"\d+\.\d+", s):
        a, b = s.split(".", 1)
        return number_to_words(int(a)) + " chấm " + " ".join(DIGITS[int(c)] for c in b)
    return number_to_words(int(s))


def strip_markdown(t: str) -> str:
    t = re.sub(r"```.*?```", " (đoạn mã) ", t, flags=re.S)
    t = re.sub(r"`([^`]*)`", r"\1", t)
    t = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", t)
    t = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", t)
    t = re.sub(r"https?://\S+", " đường dẫn ", t)
    t = re.sub(r"^\s{0,3}#{1,6}\s*", "", t, flags=re.M)
    t = re.sub(r"^\s*[-*+]\s+", "", t, flags=re.M)
    t = re.sub(r"^\s*\d+\.\s+", "", t, flags=re.M)
    t = re.sub(r"[*_~>|]+", " ", t)
    t = re.sub(r"<[^>]+>", " ", t)
    return t


EMOJI_RE = re.compile(
    "[\U0001F300-\U0001FAFF\U00002600-\U000027BF\U0001F000-\U0001F2FF\U0000FE0F\U0000200D]+"
)


def normalize(text: str) -> str:
    t = strip_markdown(text)
    t = EMOJI_RE.sub(" ", t)

    # ngày dd/mm/yyyy
    t = re.sub(
        r"(?:(?<=ngày )|(?<=Ngày ))(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b",
        lambda m: f"{number_to_words(int(m[1]))} tháng {number_to_words(int(m[2]))} năm {number_to_words(int(m[3]))}",
        t,
    )
    t = re.sub(
        r"\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b",
        lambda m: f"ngày {number_to_words(int(m[1]))} tháng {number_to_words(int(m[2]))} năm {number_to_words(int(m[3]))}",
        t,
    )
    # giờ hh:mm
    def _time(m):
        h, mi = int(m[1]), int(m[2])
        s = f"{number_to_words(h)} giờ"
        if mi:
            s += f" {number_to_words(mi)} phút"
        return s
    t = re.sub(r"\b(\d{1,2}):(\d{2})\b", _time, t)

    # tiền tệ
    cur = "|".join(re.escape(k) for k in CURRENCY)
    t = re.sub(
        rf"(\d[\d.,]*)\s*({cur})(?![A-Za-zÀ-ỹ])",
        lambda m: _num_token(m[1].rstrip(".,")) + " " + CURRENCY[m[2]],
        t,
    )
    # đơn vị
    unit_keys = sorted(UNITS, key=len, reverse=True)
    unit_re = "|".join(re.escape(k) for k in unit_keys)
    t = re.sub(
        rf"(\d[\d.,]*)\s*({unit_re})(?![A-Za-zÀ-ỹ])",
        lambda m: _num_token(m[1].rstrip(".,")) + " " + UNITS[m[2]],
        t,
    )
    # viết tắt
    for k in sorted(ABBR, key=len, reverse=True):
        if k == "&":
            t = t.replace("&", ABBR[k])
        else:
            t = re.sub(rf"(?<![\wÀ-ỹ]){re.escape(k)}(?![\wÀ-ỹ])" if k[-1] not in ".&" else re.escape(k),
                       ABBR[k], t)
    # số còn lại
    t = re.sub(r"\d[\d.,]*\d|\d", lambda m: _num_token(m[0]), t)

    t = re.sub(r"[\"“”‘’()\[\]{}<>«»]", " ", t)
    t = re.sub(r"[\r\n]+", ". ", t)
    t = re.sub(r"\s+", " ", t)
    t = re.sub(r"(\.\s*){2,}", ". ", t)
    return t.strip()


def split_sentences(text: str, max_len: int = 220):
    """Tách câu để stream; câu dài được chia tại dấu phẩy/khoảng trắng."""
    parts = re.split(r"(?<=[.!?…;:])\s+", text)
    out = []
    for p in parts:
        p = p.strip()
        if not p:
            continue
        while len(p) > max_len:
            cut = p.rfind(",", 0, max_len)
            if cut < 40:
                cut = p.rfind(" ", 0, max_len)
            if cut < 40:
                cut = max_len
            out.append(p[: cut + 1].strip())
            p = p[cut + 1:].strip()
        if p:
            out.append(p)
    return out


if __name__ == "__main__":
    import sys
    print(normalize(" ".join(sys.argv[1:])))
