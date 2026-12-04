import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Latvanyossagreszletek } from './latvanyossagreszletek';

describe('Latvanyossagreszletek', () => {
  let component: Latvanyossagreszletek;
  let fixture: ComponentFixture<Latvanyossagreszletek>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Latvanyossagreszletek],
    }).compileComponents();

    fixture = TestBed.createComponent(Latvanyossagreszletek);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
