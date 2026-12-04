import { TestBed } from '@angular/core/testing';
import { Berlet } from './berlet';

describe('Berlet', () => {
  let service: Berlet;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(Berlet);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
