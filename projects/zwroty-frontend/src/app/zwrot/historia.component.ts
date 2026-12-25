import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { Subscription } from 'rxjs';

import { HistoriaZwrotow, MAKS_DLUGOSC_NUMERU } from './zwrot.model';
import { ZwrotService } from './zwrot.service';

const FORMAT_KWOTY = new Intl.NumberFormat('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const BRAK_ZWROTOW = 'Brak zwrotów dla tego zamówienia';
const BLAD_POBRANIA = 'Nie udało się pobrać historii zwrotów';

@Component({
  selector: 'app-historia',
  templateUrl: './historia.component.html',
  styleUrl: './historia.component.css',
})
export class HistoriaComponent {
  private readonly zwroty = inject(ZwrotService);
  private zapytanie: Subscription | null = null;

  readonly numer = signal('');
  readonly historia = signal<HistoriaZwrotow | null>(null);
  readonly blad = signal(false);

  readonly wiersze = computed(() =>
    (this.historia()?.zwroty ?? []).map((pozycja) => ({ id: pozycja.id, kwota: this.kwota(pozycja.kwota), powod: pozycja.powod })),
  );
  readonly suma = computed(() => {
    const historia = this.historia();
    return historia === null ? null : this.kwota(historia.suma);
  });
  readonly komunikat = computed(() => {
    if (this.blad()) {
      return BLAD_POBRANIA;
    }
    const historia = this.historia();
    return historia !== null && historia.zwroty.length === 0 ? BRAK_ZWROTOW : '';
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.zapytanie?.unsubscribe());
  }

  pokaz(): void {
    const numer = this.numer();
    if (numer.trim() === '' || numer.length > MAKS_DLUGOSC_NUMERU) {
      return;
    }
    this.zapytanie?.unsubscribe();
    this.zapytanie = this.zwroty.historia(numer).subscribe({
      next: (historia) => {
        this.blad.set(false);
        this.historia.set(historia);
      },
      error: () => {
        this.historia.set(null);
        this.blad.set(true);
      },
    });
  }

  private kwota(wartosc: number): string {
    return `${FORMAT_KWOTY.format(wartosc)} zł`;
  }
}
