import { TestBed } from '@angular/core/testing';
import { Latvanyossag } from './latvanyossag';

describe('Latvanyossag', () => {
  let service: Latvanyossag;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(Latvanyossag);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
