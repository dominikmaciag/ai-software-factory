# Ćwiczenie E011 — spakuj i zainstaluj

Cel: przejść tę samą drogę co w odcinku na własnych plikach. Wystarczy jedna rola i jeden skill.

## 1. Uruchom walidator na tym, co już masz

```powershell
claude plugin validate <katalog-z-rolami-i-skillami> --strict
```

Sprawdź, czy każdy nagłówek (frontmatter) się czyta. Jeśli opis zawiera dwukropek ze spacją, ujmij go w cudzysłów.

## 2. Spakuj jedną rolę i jeden skill w plugin

```
moj-plugin/
├── .claude-plugin/plugin.json     # { "name": "moj-plugin", "version": "0.1.0" }
├── agents/developer.md
└── skills/testy/SKILL.md
```

Sprawdź paczkę bez instalacji: `claude --plugin-dir ./moj-plugin`. Zanotuj, pod jaką nazwą sesja widzi rolę i skill.

## 3. Zainstaluj w drugim projekcie

1. Dodaj obok pliku `.claude-plugin/marketplace.json` z jednym wpisem (`"source": "./moj-plugin"`) i wersją w nazwie katalogu.
2. `claude plugin marketplace add <ścieżka>`.
3. W drugim projekcie: `claude plugin install moj-plugin@<katalog> --scope project`.
4. Otwórz `.claude/settings.json` projektu i znajdź wpis `enabledPlugins`.

## Pytania kontrolne

- Co stanie się z wersją w projekcie, gdy zmienisz pliki paczki, ale nie zmienisz `version`?
- Dlaczego uprawnień nie da się dostarczyć w tej paczce i gdzie je trzymasz?
- Którą nazwę roli wpisujesz teraz w procedurze delegowania?
