import { Component, OnInit } from '@angular/core';

const VALOURS_URL = 'https://perchance.org/valours';

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  imports: [],
})
export class HomePage implements OnInit {
  readonly embedded = window.self !== window.top;
  readonly valoursUrl = VALOURS_URL;

  ngOnInit(): void {
    if (!this.embedded) {
      window.location.replace(VALOURS_URL);
    }
  }
}
