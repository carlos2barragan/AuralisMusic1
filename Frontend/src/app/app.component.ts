import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { MusicPlayerComponent } from './components/music-player/music-player.component';
import { NowPlayingPanelComponent } from './components/now-playing-panel/now-playing-panel.component';
import { KaraokeComponent } from './components/karaoke/karaoke.component';
import { MoodService } from './services/mood.service';
import { AmbientService } from './services/ambient.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, MusicPlayerComponent, NowPlayingPanelComponent, KaraokeComponent],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css']
})
export class AppComponent {
  title = 'Frontend';

  // Al inyectarlos se activan: el ánimo aplica su acento y el color ambiente sigue a la canción.
  constructor(_mood: MoodService, _ambient: AmbientService) {}
}
