import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { ZwrotComponent } from './zwrot.component';

describe('ZwrotComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [ZwrotComponent], providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('wysyła numer zamówienia, kwotę i powód', () => {
    const ekran = TestBed.createComponent(ZwrotComponent).componentInstance;
    ekran.formularz.setValue({ numerZamowienia: 'ZAM-1', kwota: 20, powod: 'Zły rozmiar' });
    ekran.wyslij();

    const zadanie = http.expectOne('/api/zwroty');
    expect(zadanie.request.body).toEqual({ numerZamowienia: 'ZAM-1', kwota: 20, powod: 'Zły rozmiar' });
    zadanie.flush({});
    expect(ekran.komunikat()).toBe('Zwrot przyjęty.');
  });

  it('nie wysyła formularza bez kwoty', () => {
    const ekran = TestBed.createComponent(ZwrotComponent).componentInstance;
    ekran.formularz.patchValue({ numerZamowienia: 'ZAM-1', powod: 'Zły rozmiar' });
    ekran.wyslij();
    expect(ekran.komunikat()).toBe('Uzupełnij wszystkie pola.');
  });

  it('nie przyjmuje ułamka grosza', () => {
    const { kwota } = TestBed.createComponent(ZwrotComponent).componentInstance.formularz.controls;
    kwota.setValue(149.99);
    expect(kwota.valid).toBeTrue();
    kwota.setValue(149.999);
    expect(kwota.valid).toBeFalse();
  });

  it('przyjmuje powód do 200 znaków', () => {
    const { powod } = TestBed.createComponent(ZwrotComponent).componentInstance.formularz.controls;
    powod.setValue('a'.repeat(200));
    expect(powod.valid).toBeTrue();
    powod.setValue('a'.repeat(201));
    expect(powod.valid).toBeFalse();
  });
});
