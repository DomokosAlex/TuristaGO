import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ElfelejtettJelszo } from './elfelejtett-jelszo';

describe('ElfelejtettJelszo', () => {
  let component: ElfelejtettJelszo;
  let fixture: ComponentFixture<ElfelejtettJelszo>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ElfelejtettJelszo],
    }).compileComponents();

    fixture = TestBed.createComponent(ElfelejtettJelszo);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
