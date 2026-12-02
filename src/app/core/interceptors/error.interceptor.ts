import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import Swal from 'sweetalert2';
import { AuthService } from '../../services/auth.service';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      let errorMsg = 'Ocurrió un error inesperado.';

      if (error.error && error.error.detail) {
        errorMsg = typeof error.error.detail === 'string' 
          ? error.error.detail 
          : JSON.stringify(error.error.detail);
      } else if (error.status === 0) {
        errorMsg = 'No se pudo conectar con el servidor. Verifica tu conexión.';
      }

      if (error.status === 401) {
        // Ignorar el interceptor para rutas de login para no spamear doble error si el componente ya lo maneja
        if (!req.url.includes('/login') && authService.isLoggedIn()) {
          Swal.fire({
            toast: true,
            position: 'top-end',
            icon: 'warning',
            title: 'Sesión expirada',
            text: 'Por favor inicia sesión nuevamente.',
            showConfirmButton: false,
            timer: 3000
          });
          authService.logout();
        }
      } else if (error.status === 403) {
        Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'error',
          title: 'Acceso Denegado',
          text: errorMsg,
          showConfirmButton: false,
          timer: 3000
        });
      } else if (error.status >= 500) {
        Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'error',
          title: 'Error del Servidor',
          text: 'Ocurrió un problema en el servidor. Intenta de nuevo más tarde.',
          showConfirmButton: false,
          timer: 3000
        });
      } else if (error.status === 429) {
        Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'warning',
          title: 'Demasiadas peticiones',
          text: 'Por favor, espera unos segundos antes de intentar de nuevo.',
          showConfirmButton: false,
          timer: 3000
        });
      } else if (error.status >= 400 && !req.url.includes('/login')) {
        // Solo mostrar generic toasts si no es el login, ya que el login maneja sus propios errores visuales
        Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'error',
          title: 'Error',
          text: errorMsg,
          showConfirmButton: false,
          timer: 3000
        });
      }

      return throwError(() => error);
    })
  );
};
