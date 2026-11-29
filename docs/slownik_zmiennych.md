| Nazwa kolumny  | Typ      | Opis                                                 | Wartości / jednostka         | Źródło    |
| -------------- | -------- | ---------------------------------------------------- | ---------------------------- | --------- |
| productName	 | string   | Typ paliwa                                           | 5 unikalnych wartości        | Orlen API |
| effectiveDate  | datetime | Data obowiązywania ceny                              | YYYY-MM-DDT00:00:01          | Orlen API |
| publishFrom	 | datetime | Data publikacji                                      | YYYY-MM-DDT00:00:00          | Orlen API |
| value	         | float    | Cena	                                               | > 0                          | Orlen API |
| locationName	 | string   | Nazwa województwa	                                   | null                         | Orlen API |
| locationSymbol | string   | Symbol województwa                                   | null                         | Orlen API |
| unit       	 | string   | Jednostka                                            | PLN/m3                       | Orlen API |
| productId	     | int      | Identyfikator typu                                   | 41-44, 46                    | Orlen API |
| id-pozycja	 | int      | Identyfikator produktu                               | > 0                          | GUS API   |
| symbol	     | int      | Symbol przypisany do danej pozycji                   | 1 - 24                       | GUS API   |
| nazwa-pozycja	 | string   | Nazwa artykułu oraz ilość/waga                       | nazwa + ilość/waga/pojemność | GUS API   |
| wartosc	     | float    | Cena produktu                                        | zł                           | GUS API   |
| precyzja	     | int      | Liczba miejsc dziesiętnych dla wartości              | 2                            | GUS API   |
| id-daty	     | year     | Rok przypisany obserwacji                            | 2019 - 2026                  | GUS API   |
| id-okres	     | int      | Identyfikator danego miesiąca obserwacji             | 247 - 258                    | GUS API   |
| id-pozycja1    | int      | Identyfikator pozycji w strukturze GUS               | 33617                        | GUS API   |
| id-wymiar      | int      | Identyfikator wymiaru przypisany dla produktu        | 566                          | GUS API   |
| nazwa-wymiar   | string   | Nazwa kategorii                                      | Towary żywnościowe           | GUS API   |
| id-zmienna     | int      | Identyfikator zmiennej której dotyczą dane           | 303                          | GUS API   |
| id-przekroj    | int      | Numer przekroju danych                               | 740                          | GUS API   |
| data-poczatku  | date     | Data początku obowiązywania pozycji w strukturze GUS | 1.01.2010                    | GUS API   |
| data-konca     | date     | Data końca obowiązywania pozycji w strukturze GUS    | 31.12.9999                   | GUS API   |