import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';

import { AppComponent } from './app.component';

describe('AppComponent', () => {
  it('pokazuje formularz zwrotu', () => {
    TestBed.configureTestingModule({ imports: [AppComponent], providers: [provideHttpClient()] });
    const ekran = TestBed.createComponent(AppComponent);
    ekran.detectChanges();
    expect((ekran.nativeElement as HTMLElement).querySelector('h1')?.textContent).toContain('Zwrot');
  });
});
