import { Component } from '@angular/core';

import { RouterOutlet } from '@angular/router';
import { Navbar } from '../../shared/navbar/navbar';
import { Footer } from '../../shared/footer/footer';

@Component({
  imports: [RouterOutlet, Navbar, Footer],
  selector: 'app-fo-keret',
  styleUrl: './fo-keret.css',
  templateUrl: './fo-keret.html',
})
export class FoKeret {}
