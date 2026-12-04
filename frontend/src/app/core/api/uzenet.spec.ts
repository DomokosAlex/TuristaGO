import { TestBed } from '@angular/core/testing';
import { Uzenet } from './uzenet';

describe('Uzenet', () => {
  let service: Uzenet;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(Uzenet);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
