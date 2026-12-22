import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';

import { MAKS_DLUGOSC_NUMERU, MAKS_DLUGOSC_POWODU } from './zwrot.model';
import { ZwrotService } from './zwrot.service';

@Component({
  selector: 'app-zwrot',
  imports: [ReactiveFormsModule],
  templateUrl: './zwrot.component.html',
  styleUrl: './zwrot.component.css',
})
export class ZwrotComponent {
  private readonly zwroty = inject(ZwrotService);

  readonly maksDlugoscNumeru = MAKS_DLUGOSC_NUMERU;
  readonly maksDlugoscPowodu = MAKS_DLUGOSC_POWODU;
  readonly komunikat = signal('');
  readonly formularz = new FormGroup({
    numerZamowienia: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(MAKS_DLUGOSC_NUMERU)] }),
    kwota: new FormControl<number | null>(null, [Validators.required, Validators.min(0.01), Validators.pattern(/^\d+(\.\d{1,2})?$/)]),
    powod: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(MAKS_DLUGOSC_POWODU)] }),
  });

  wyslij(): void {
    const { numerZamowienia, kwota, powod } = this.formularz.getRawValue();
    if (this.formularz.invalid || kwota === null) {
      this.komunikat.set('Uzupełnij wszystkie pola.');
      return;
    }
    this.zwroty.zglos({ numerZamowienia, kwota, powod }).subscribe({
      next: () => this.komunikat.set('Zwrot przyjęty.'),
      error: () => this.komunikat.set('Nie udało się wysłać zwrotu.'),
    });
  }
}
