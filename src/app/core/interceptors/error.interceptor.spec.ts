import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { NavigationEnd, provideRouter, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { filter } from 'rxjs/operators';
import Swal from 'sweetalert2';
import { loginGuard } from '../../guards/login.guard';
import { errorInterceptor } from './error.interceptor';

describe('Sesión vencida', () => {
  afterEach(() => sessionStorage.clear());

  it('borra el token y permite entrar al login aunque esté protegido por el guard', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'login', canActivate: [loginGuard], children: [] },
          { path: 'dashboard', children: [] }
        ]),
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting()
      ]
    });
    spyOn(Swal, 'fire').and.stub();
    sessionStorage.setItem('token', 'vencido');

    const router = TestBed.inject(Router);
    await router.navigateByUrl('/dashboard');
    const login = firstValueFrom(router.events.pipe(
      filter(event => event instanceof NavigationEnd && event.urlAfterRedirects === '/login')
    ));
    TestBed.inject(HttpClient).get('/v1/productos/').subscribe({ error: () => {} });
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/v1/productos/').flush(null, { status: 401, statusText: 'Unauthorized' });

    await login;
    expect(sessionStorage.getItem('token')).toBeNull();
    expect(router.url).toBe('/login');
    http.verify();
  });
});
