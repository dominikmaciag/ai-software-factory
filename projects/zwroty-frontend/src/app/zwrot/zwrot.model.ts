export interface ZgloszenieZwrotu {
  numerZamowienia: string;
  kwota: number;
  powod: string;
}

export const MAKS_DLUGOSC_NUMERU = 30;
export const MAKS_DLUGOSC_POWODU = 200;
