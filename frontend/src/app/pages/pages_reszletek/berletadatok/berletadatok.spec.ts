import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Berletadatok } from './berletadatok';

describe('Berletadatok', () => {
  let component: Berletadatok;
  let fixture: ComponentFixture<Berletadatok>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Berletadatok],
    }).compileComponents();

    fixture = TestBed.createComponent(Berletadatok);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
