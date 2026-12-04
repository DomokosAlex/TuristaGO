import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Latvanyossagok } from './latvanyossagok';

describe('Latvanyossagok', () => {
  let component: Latvanyossagok;
  let fixture: ComponentFixture<Latvanyossagok>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Latvanyossagok],
    }).compileComponents();

    fixture = TestBed.createComponent(Latvanyossagok);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
