import { TestBed } from '@angular/core/testing';
import { Csoport } from './csoport';

describe('Csoport', () => {
  let service: Csoport;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(Csoport);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
