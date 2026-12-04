import { TestBed } from '@angular/core/testing';
import { Rendeles } from './rendeles';

describe('Rendeles', () => {
  let service: Rendeles;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(Rendeles);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
