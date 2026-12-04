import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DashboardLatvanyossagAdmin } from './dashboard-latvanyossag-admin';

describe('DashboardLatvanyossagAdmin', () => {
  let component: DashboardLatvanyossagAdmin;
  let fixture: ComponentFixture<DashboardLatvanyossagAdmin>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DashboardLatvanyossagAdmin],
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardLatvanyossagAdmin);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
