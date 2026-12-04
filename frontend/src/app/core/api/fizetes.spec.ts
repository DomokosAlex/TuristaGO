import { TestBed } from '@angular/core/testing';
import { Fizetesbarion } from './fizetesbarion';

describe('Fizetes', () => {
  let service: Fizetesbarion;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(Fizetesbarion);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
