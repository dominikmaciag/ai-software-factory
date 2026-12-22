import { Component } from '@angular/core';

import { ZwrotComponent } from './zwrot/zwrot.component';

@Component({
  selector: 'app-root',
  imports: [ZwrotComponent],
  template: '<app-zwrot />',
})
export class AppComponent {}
