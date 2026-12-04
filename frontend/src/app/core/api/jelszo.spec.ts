import { TestBed } from '@angular/core/testing';
import { Jelszo } from './jelszo';

describe('Jelszo', () => {
  let service: Jelszo;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(Jelszo);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
