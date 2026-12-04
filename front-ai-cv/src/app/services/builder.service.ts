import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { BuilderAnswers, BuilderResult } from '../interfaces/builder.interface';
import { ApiResponse } from '../interfaces/cv.interface';

@Injectable({
  providedIn: 'root',
})
export class BuilderService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  buildCv(answers: BuilderAnswers): Observable<ApiResponse<BuilderResult>> {
    return this.http.post<ApiResponse<BuilderResult>>(`${this.apiUrl}/cv/build`, { answers });
  }
}
