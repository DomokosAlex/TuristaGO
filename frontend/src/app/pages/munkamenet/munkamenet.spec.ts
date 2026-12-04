import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Munkamenet } from './munkamenet';

describe('Munkamenet', () => {
  let component: Munkamenet;
  let fixture: ComponentFixture<Munkamenet>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Munkamenet],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Munkamenet);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
