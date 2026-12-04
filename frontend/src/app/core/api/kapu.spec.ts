import { TestBed } from '@angular/core/testing';
import { Kapu } from './kapu';

describe('Kapu', () => {
  let service: Kapu;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(Kapu);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
