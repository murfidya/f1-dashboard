"""Constructor colours (hand-picked; the dataset has none). Unknown -> neutral."""
NEUTRAL = "#8a8f98"

COLORS = {
    "ferrari": "#e8002d", "mercedes": "#27f4d2", "red_bull": "#3671c6",
    "mclaren": "#ff8000", "aston_martin": "#229971", "alpine": "#ff87bc",
    "williams": "#64c4ff", "rb": "#6692ff", "alphatauri": "#5e8faa",
    "toro_rosso": "#469bff", "haas": "#b6babd", "sauber": "#52e252",
    "alfa": "#c92d4b", "kick_sauber": "#52e252", "renault": "#ffd800",
    "lotus_f1": "#ffb800", "racing_point": "#f596c8", "force_india": "#f596c8",
    "brawn": "#c8ff00", "bmw_sauber": "#2b6cc4", "toyota": "#cc1e1e",
    "jordan": "#f2c500", "benetton": "#00a859", "tyrrell": "#1f4e9c",
    "brabham": "#1b6b3a", "cadillac": "#a8a9ad", "audi": "#f50537",
    "team_lotus": "#1b6b3a", "mclaren_": "#ff8000",
}


def color_for(ref: str | None) -> str:
    return COLORS.get(ref or "", NEUTRAL)
