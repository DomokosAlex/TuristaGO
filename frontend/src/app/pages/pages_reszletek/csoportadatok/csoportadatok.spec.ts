import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Csoportadatok } from './csoportadatok';

describe('Csoportadatok', () => {
  let component: Csoportadatok;
  let fixture: ComponentFixture<Csoportadatok>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Csoportadatok],
    }).compileComponents();

    fixture = TestBed.createComponent(Csoportadatok);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
