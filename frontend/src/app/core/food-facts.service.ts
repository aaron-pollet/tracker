import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { parseProduct, Product } from './food-facts';

/** Only the fields the app uses, to keep the answer small. */
const FIELDS = 'product_name,brands,nutriments,serving_quantity';

/** Looks products up in Open Food Facts. Only the barcode is sent. */
@Injectable({ providedIn: 'root' })
export class FoodFactsService {
  private readonly http = inject(HttpClient);

  /** The product, or null when Open Food Facts doesn't know it (or has no calories for it). */
  async lookup(code: string): Promise<Product | null> {
    const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json`;
    const raw = await firstValueFrom(this.http.get<unknown>(url, { params: { fields: FIELDS } }));
    return parseProduct(code, raw);
  }
}
