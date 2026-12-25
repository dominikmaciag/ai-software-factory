import { Component } from '@angular/core';

import { HistoriaComponent } from './zwrot/historia.component';
import { ZwrotComponent } from './zwrot/zwrot.component';

@Component({
  selector: 'app-root',
  imports: [ZwrotComponent, HistoriaComponent],
  template: '<app-zwrot /><app-historia />',
})
export class AppComponent {}
