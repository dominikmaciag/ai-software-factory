export interface ZgloszenieZwrotu {
  numerZamowienia: string;
  kwota: number;
  powod: string;
}

export interface PozycjaHistorii {
  id: number;
  kwota: number;
  powod: string;
}

export interface HistoriaZwrotow {
  numerZamowienia: string;
  zwroty: PozycjaHistorii[];
  suma: number;
}

export const MAKS_DLUGOSC_NUMERU = 30;
export const MAKS_DLUGOSC_POWODU = 200;
