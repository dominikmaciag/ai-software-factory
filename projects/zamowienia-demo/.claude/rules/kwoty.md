---
paths:
  - "src/main/java/**/*.java"
---

# Kwoty w kodzie produkcyjnym

- Kwoty to zawsze `BigDecimal`. Nie używaj `double` ani `float`.
- Zaokrąglanie: `setScale(2, RoundingMode.HALF_UP)`.
- Kwoty porównuj przez `compareTo`, nie przez `equals`.
- Stałe kwotowe twórz z napisu: `new BigDecimal("1000")`.
