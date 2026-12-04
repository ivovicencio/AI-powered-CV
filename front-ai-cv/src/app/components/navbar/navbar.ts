import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { InstallPrompt } from '../install-prompt/install-prompt';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, InstallPrompt],
  templateUrl: './navbar.html',
  styleUrl: './navbar.css',
})
export class Navbar {}
