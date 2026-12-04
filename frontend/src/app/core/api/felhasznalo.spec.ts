import { TestBed } from '@angular/core/testing';
import { Felhasznalo } from './felhasznalo';

describe('Felhasznalo', () => {
  let service: Felhasznalo;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(Felhasznalo);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
