import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TisztaKeret } from './tiszta-keret';

describe('TisztaKeret', () => {
  let component: TisztaKeret;
  let fixture: ComponentFixture<TisztaKeret>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TisztaKeret],
    }).compileComponents();

    fixture = TestBed.createComponent(TisztaKeret);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
