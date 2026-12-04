import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { NyitvatartasKezelo } from './nyitvatartas-kezelo';

describe('NyitvatartasKezelo', () => {
  let component: NyitvatartasKezelo;
  let fixture: ComponentFixture<NyitvatartasKezelo>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NyitvatartasKezelo],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(NyitvatartasKezelo);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
