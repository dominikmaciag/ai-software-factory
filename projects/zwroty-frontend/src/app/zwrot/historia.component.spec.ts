import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AppComponent } from '../app.component';
import { HistoriaComponent } from './historia.component';
import { HistoriaZwrotow, PozycjaHistorii } from './zwrot.model';

// Historia zwrotów zamówienia: wymaganie jako testy. Numer w nazwie testu to numer kryterium akceptacji z wymagania.
// Kontrakt odpowiedzi: docs/api.md. Identyfikatory elementów ekranu (historia, historia-numer, pokaz-zwroty, historia-lista z elementami
// klasy zwrot, historia-suma, historia-komunikat) są częścią wymagania: po nich ekran czyta przebieg od formularza do historii.
describe('HistoriaComponent', () => {
  const PIERWSZY: PozycjaHistorii = { id: 1, kwota: 149.99, powod: 'Za mały rozmiar' };
  const DRUGI: PozycjaHistorii = { id: 2, kwota: 20, powod: 'Uszkodzone opakowanie' };
  const HISTORIA: HistoriaZwrotow = { numerZamowienia: 'ZAM-17', zwroty: [PIERWSZY, DRUGI], suma: 169.99 };
  let http: HttpTestingController;
  let ekran: ComponentFixture<HistoriaComponent>;

  const element = (id: string): HTMLElement => ekran.nativeElement.querySelector(`#${id}`);
  const tekst = (wezel: Element | null): string => (wezel?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const wiersze = (): string[] => Array.from(ekran.nativeElement.querySelectorAll('#historia-lista .zwrot')).map((w) => tekst(w as Element));
  const pokaz = (numer: string): void => {
    const pole = element('historia-numer') as HTMLInputElement;
    pole.value = numer;
    pole.dispatchEvent(new Event('input'));
    element('pokaz-zwroty').click();
    ekran.detectChanges();
  };
  const odpowiedz = (numer: string, historia: HistoriaZwrotow): void => {
    http.expectOne((zadanie) => zadanie.method === 'GET' && zadanie.urlWithParams === `/api/zwroty?numerZamowienia=${numer}`).flush(historia);
    ekran.detectChanges();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [HistoriaComponent], providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    ekran = TestBed.createComponent(HistoriaComponent);
    ekran.detectChanges();
  });

  afterEach(() => http.verify());

  it('kryterium 1: pyta API o zwroty wpisanego zamówienia i pokazuje kwotę oraz powód każdego w kolejności z odpowiedzi', () => {
    pokaz('ZAM-17');
    odpowiedz('ZAM-17', HISTORIA);

    expect(wiersze().length).toBe(2);
    expect(wiersze()[0]).toContain('149,99 zł');
    expect(wiersze()[0]).toContain('Za mały rozmiar');
    expect(wiersze()[1]).toContain('20,00 zł');
    expect(wiersze()[1]).toContain('Uszkodzone opakowanie');
  });

  it('kryterium 2: pokazuje sumę z odpowiedzi i sam jej nie liczy', () => {
    pokaz('ZAM-17');
    odpowiedz('ZAM-17', HISTORIA);
    expect(tekst(element('historia-suma'))).toContain('169,99 zł');

    pokaz('ZAM-18');
    odpowiedz('ZAM-18', { numerZamowienia: 'ZAM-18', zwroty: [{ id: 3, kwota: 20, powod: 'Zły kolor' }], suma: 500 });
    expect(tekst(element('historia-suma'))).toContain('500,00 zł');
  });

  it('kryterium 3: pokazuje kwoty z dwoma miejscami po przecinku i walutą', () => {
    pokaz('ZAM-19');
    odpowiedz('ZAM-19', { numerZamowienia: 'ZAM-19', zwroty: [{ id: 4, kwota: 20, powod: 'Zły kolor' }, { id: 5, kwota: 0.5, powod: 'Dopłata' }], suma: 20.5 });

    expect(wiersze()[0]).toContain('20,00 zł');
    expect(wiersze()[1]).toContain('0,50 zł');
    expect(tekst(element('historia-suma'))).toContain('20,50 zł');
  });

  it('kryterium 4: pokazuje komunikat i zero, gdy zamówienie nie ma zwrotów', () => {
    pokaz('ZAM-99');
    odpowiedz('ZAM-99', { numerZamowienia: 'ZAM-99', zwroty: [], suma: 0 });

    expect(wiersze().length).toBe(0);
    expect(tekst(element('historia-komunikat'))).toBe('Brak zwrotów dla tego zamówienia');
    expect(tekst(element('historia-suma'))).toContain('0,00 zł');
  });

  it('kryterium 5: nie wysyła zapytania bez numeru ani z numerem dłuższym niż 30 znaków', () => {
    pokaz('');
    pokaz('   ');
    pokaz('x'.repeat(31));

    http.expectNone(() => true);

    pokaz('x'.repeat(30));
    odpowiedz('x'.repeat(30), { numerZamowienia: 'x'.repeat(30), zwroty: [], suma: 0 });
  });

  it('kryterium 6: po zmianie numeru pokazuje tylko zwroty nowego zamówienia', () => {
    pokaz('ZAM-17');
    odpowiedz('ZAM-17', HISTORIA);
    pokaz('ZAM-18');
    odpowiedz('ZAM-18', { numerZamowienia: 'ZAM-18', zwroty: [{ id: 3, kwota: 35, powod: 'Zły kolor' }], suma: 35 });

    expect(wiersze().length).toBe(1);
    expect(wiersze()[0]).toContain('35,00 zł');
    expect(wiersze()[0]).not.toContain('Za mały rozmiar');
  });

  it('błąd API: pokazuje komunikat i chowa poprzednią listę', () => {
    pokaz('ZAM-17');
    odpowiedz('ZAM-17', HISTORIA);
    pokaz('ZAM-18');
    http.expectOne((zadanie) => zadanie.urlWithParams === '/api/zwroty?numerZamowienia=ZAM-18').flush('Awaria', { status: 500, statusText: 'Server Error' });
    ekran.detectChanges();

    expect(wiersze().length).toBe(0);
    expect(tekst(element('historia-komunikat'))).toBe('Nie udało się pobrać historii zwrotów');
  });

  it('samo wpisanie numeru nie wysyła zapytania: pyta dopiero przycisk', () => {
    const pole = element('historia-numer') as HTMLInputElement;
    pole.value = 'ZAM-17';
    pole.dispatchEvent(new Event('input'));
    ekran.detectChanges();

    http.expectNone(() => true);
  });

  it('numer ze spacjami na brzegach idzie do API dosłownie, bez przycinania', () => {
    pokaz(' ZAM-17 ');
    http
      .expectOne((zadanie) => zadanie.method === 'GET' && decodeURIComponent(zadanie.urlWithParams) === '/api/zwroty?numerZamowienia= ZAM-17 ')
      .flush({ numerZamowienia: ' ZAM-17 ', zwroty: [], suma: 0 });
    ekran.detectChanges();

    expect(tekst(element('historia-komunikat'))).toBe('Brak zwrotów dla tego zamówienia');
  });

  it('numer ze znakiem plus idzie do API dosłownie: plus jest zakodowany i nie zamienia się w spację', () => {
    pokaz('ZAM+17');
    http
      .expectOne((zadanie) => zadanie.method === 'GET' && zadanie.urlWithParams === '/api/zwroty?numerZamowienia=ZAM%2B17')
      .flush({ numerZamowienia: 'ZAM+17', zwroty: [], suma: 0 });
    ekran.detectChanges();

    expect(tekst(element('historia-komunikat'))).toBe('Brak zwrotów dla tego zamówienia');
  });

  it('ekran aplikacji pokazuje formularz zwrotu i historię zwrotów', () => {
    const aplikacja = TestBed.createComponent(AppComponent);
    aplikacja.detectChanges();

    expect(aplikacja.nativeElement.querySelector('app-zwrot')).not.toBeNull();
    expect(aplikacja.nativeElement.querySelector('app-historia')).not.toBeNull();
  });

  it('ekran aplikacji: historia leży w tej samej kolumnie i ma tę samą czcionkę co formularz', () => {
    const aplikacja = TestBed.createComponent(AppComponent);
    aplikacja.detectChanges();
    const formularz = aplikacja.nativeElement.querySelector('app-zwrot form') as HTMLElement;
    const historia = aplikacja.nativeElement.querySelector('app-historia #historia') as HTMLElement;

    expect(historia).not.toBeNull();
    expect(Math.round(historia.getBoundingClientRect().left)).toBe(Math.round(formularz.getBoundingClientRect().left));
    expect(Math.round(historia.getBoundingClientRect().width)).toBe(Math.round(formularz.getBoundingClientRect().width));
    expect(getComputedStyle(historia).fontFamily).toBe(getComputedStyle(formularz).fontFamily);
  });

  it('ekran aplikacji: pole numeru i przycisk historii wyglądają jak pole i przycisk formularza (ta sama czcionka i wcięcia)', () => {
    const aplikacja = TestBed.createComponent(AppComponent);
    aplikacja.detectChanges();
    const styl = (selektor: string): CSSStyleDeclaration => getComputedStyle(aplikacja.nativeElement.querySelector(selektor) as HTMLElement);

    for (const [zHistorii, zFormularza] of [['#historia-numer', '#numer'], ['#pokaz-zwroty', '#wyslij']]) {
      expect(styl(zHistorii).fontFamily).toBe(styl(zFormularza).fontFamily);
      expect(styl(zHistorii).fontSize).toBe(styl(zFormularza).fontSize);
      expect(styl(zHistorii).padding).toBe(styl(zFormularza).padding);
    }
  });
});
