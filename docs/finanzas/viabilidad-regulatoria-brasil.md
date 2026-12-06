# Viabilidad regulatoria, fiscal y de pagos del modelo de cobro — Búzios Flow (Brasil)

> **Esto no es asesoría jurídica ni contable.** Es una investigación con fuentes primarias para preparar la consulta
> con un abogado y un contador brasileños. Cada afirmación lleva su fuente y fecha de acceso. **NO VERIFICADO**
> indica que no se pudo leer en una fuente oficial o primaria (página bloqueada, texto no publicado o solo fuentes
> secundarias). Nada de esto se ha validado con un profesional.

Estado: borrador de investigación, 2026-12-05. Rama `work/rc-1.0`. No se tocó código.
Complementa `docs/pagos/comparativa-pasarelas-brasil.md` (tarifas leídas el 2026-12-04),
`docs/politicas-comerciales.md` y `docs/legal/expediente-pendientes-juridicos.md` (C1, C2, C3, C5).

## 0. Modelo evaluado (requisito de Dirección)

| Componente | Quién paga | Cómo aparece |
|---|---|---|
| (a) Tarifa de servicio al viajero | Viajero | Línea aparte; 12 % propuesto para hospedaje |
| (b) Comisión comercial | Proveedor | Se descuenta del repasse; 10 % hospedaje, 15–20 % otras categorías |
| (c) Costo real de procesamiento (referencia 3 % del total cobrado) | 50 % viajero / 50 % proveedor | Viajero: línea visible "participação no processamento"; proveedor: descuento en el repasse. La plataforma absorbe 0 % |
| Precio distinto por medio de pago | Viajero | Pix vs débito vs crédito vs cuotas |

## 1. Resumen ejecutivo

| # | Pregunta | Veredicto | En una línea |
|---|---|---|---|
| 1 | Derecho del consumidor (tarifa de servicio + recargo por procesamiento) | **Viable con condiciones** | Lícito si el precio total final por medio de pago se muestra antes de elegir/confirmar, cada cargo está discriminado y la etiqueta corresponde a un costo real. Hay lecturas de PROCON que solo admiten *descuentos* por medio de pago: presentarlo como "desconto no Pix" reduce el riesgo. |
| 2 | Reglas de marcas / adquirentes | **Viable con condiciones** | La Lei 13.455/2017 anula las cláusulas de arreglos de pago que prohíben diferenciar precios. El texto regional Brasil de Visa/Mastercard y la cláusula exacta de Asaas/Stripe: NO VERIFICADO; pedir confirmación por escrito a la pasarela. |
| 3 | Intermediación de pagos / BCB | **Viable con condiciones** (con split de pasarela) / **Riesgoso** (si la plataforma retiene y repasa fondos) | No pedir autorización BCB si el dinero lo custodia y liquida una institución de pago autorizada (subcuentas/split) y la app no mantiene saldos de terceros. Ser subcredenciador es ahora más pesado (Res. BCB 522/2025). |
| 4 | Impuestos | **Viable con condiciones** | Base propia = tarifa de servicio + comisión + participação no processamento cobrada al viajero. Ese último ítem es **ingreso gravado** (ISS, PIS/COFINS, IRPJ/CSLL), así que "la plataforma absorbe 0 %" no se cumple después de impuestos salvo que también se recalcule. Desde 2027 la plataforma es responsable solidaria de IBS/CBS de proveedores que no emitan documento fiscal (LC 214/2025, art. 22). |
| 5 | Turismo (Cadastur, agencia) | **Viable con condiciones** | Por la definición legal (Lei 11.771/2008, art. 27) la plataforma encaja como **agência de turismo**: Cadastur obligatorio y número de Cadastur en toda la promoción. Búzios no cobra una tasa turística por visitante que la plataforma deba recaudar (NO VERIFICADO en fuente oficial). |
| 6 | Bases de tarifas de pasarelas | **Viable con condiciones** | Las tarifas se cobran sobre el **monto bruto** cobrado: el traslado al viajero exige *gross-up*. La tarifa de Pix de Asaas es **fija** (no 3 %): aplicar "3 %" a todos los medios haría que la línea "participação no processamento" no corresponda al costo real. Tarifas de procesamiento no se recuperan en reembolsos parciales/contracargos. |

**Veredicto global: viable con condiciones.** Las tres condiciones que más pesan: (1) checkout que muestre el total
final por medio de pago antes de confirmar, sin cargos que aparezcan al final; (2) estructura de pagos con split en
una institución de pago autorizada, sin custodia propia de fondos; (3) decisión fiscal sobre la línea de
procesamiento (ingreso gravado) y emisión de NFS-e por la parte propia, con contrato de intermediación con cada
proveedor.

## 2. Pregunta 1 — Derecho del consumidor

### 2.1 Normas aplicables (texto leído)

- **Lei 13.455/2017, art. 1º**: "Fica autorizada a diferenciação de preços de bens e serviços oferecidos ao público em
  função do prazo ou do instrumento de pagamento utilizado." Parágrafo único: es **nula** la cláusula de arreglos de
  pago que prohíba o restrinja esa diferenciación. **Art. 2º** añade el art. 5º-A a la Lei 10.962/2004: el proveedor
  "deve informar, em local e formato visíveis ao consumidor, eventuais descontos oferecidos em função do prazo ou do
  instrumento de pagamento utilizado", con sanciones del CDC.
  Fuente: https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2017/lei/l13455.htm (acceso 2026-12-05).
- **CDC (Lei 8.078/1990)**, fuente https://www.planalto.gov.br/ccivil_03/leis/l8078compilado.htm (acceso 2026-12-05):
  - Art. 6º, III: derecho básico a "informação adequada e clara" sobre productos y servicios, incluido el precio.
  - Art. 31: la oferta debe asegurar "informações corretas, claras, precisas, ostensivas e em língua portuguesa".
  - Art. 39, I (venta casada), V ("vantagem manifestamente excessiva") y X ("elevar sem justa causa o preço").
  - Art. 51, IV: nulas las cláusulas que pongan al consumidor en "desvantagem exagerada".
  - Art. 52 (crédito/financiamiento): informar previamente precio en moneda nacional, intereses y tasa efectiva anual,
    acréscimos, número y periodicidad de cuotas y **total a pagar con y sin financiamiento**.
  - Art. 54-B (incluido por la **Lei 14.181/2021**, superendividamiento): en crédito y venta a plazo, además del art. 52,
    costo efectivo total, tasa mensual efectiva, valor de cuotas, identificación del proveedor y derecho a liquidación
    anticipada.
- **Decreto 5.903/2006**, fuente https://www.planalto.gov.br/ccivil_03/_ato2004-2006/2006/decreto/d5903.htm (acceso
  2026-12-05): art. 2º (precio informado de forma correcta, clara, precisa, ostensiva y legible); art. 3º ("deverá ser
  informado discriminando-se o total à vista"; en parcelamiento, valor total financiado, número y valor de cuotas,
  intereses y "eventuais acréscimos e encargos"); art. 9º, IV (prohibido "informar preços apenas em parcelas, obrigando
  o consumidor ao cálculo do total"); art. 10, parágrafo único: aplica al comercio electrónico.
- **Decreto 7.962/2013** (comercio electrónico), fuente
  https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2013/decreto/d7962.htm (acceso 2026-12-05): art. 2º, IV,
  "discriminação, no preço, de quaisquer despesas adicionais ou acessórias, tais como as de entrega ou seguros"; art.
  4º, I, "apresentar sumário do contrato antes da contratação".

### 2.2 Jurisprudencia sobre "taxa de conveniência"

- **REsp 1.737.428/RS (STJ, 3ª Turma)**: en marzo de 2019 la consideró abusiva (venta casada). En **EDcl, julgados el
  06/10/2020 (DJe 19/11/2020)**, por mayoría (voto vencedor Min. Paulo de Tarso Sanseverino), se readecuó: la cobranza
  **solo es abusiva cuando se incumple el deber de información precontractual**; se mantuvo la obligación de informar
  el **precio total** de la compra destacando el valor de la tarifa, con analogía al Tema 938 (corretagem). Fuentes:
  STJ, Informativo 683 (https://processo.stj.jus.br/jurisprudencia/externo/informativo/?aplicacao=informativo&acao=pesquisar&livre=%40cnot%3D017949)
  y noticia STJ 15/10/2020
  (https://www.stj.jus.br/sites/portalp/Paginas/Comunicacao/Noticias/15102020-STJ-readequa-entendimento-sobre-abuso-da-taxa-de-conveniencia-em-venda-de-ingressos-pela-internet.aspx).
  Ambas devolvieron HTTP 403 al lector automático; el contenido se tomó de los extractos oficiales en el buscador
  (acceso 2026-12-05). **Lectura íntegra del acórdão: NO VERIFICADO.**
- **Decisión de 2024 (STJ, 4ª Turma)**: noticia oficial del 07/05/2024, "Cobrança de taxa de conveniência é legal mesmo
  que o ingresso seja retirado na bilheteria do evento"
  (https://www.stj.jus.br/sites/portalp/Paginas/Comunicacao/Noticias/2024/07052024-Cobranca-de-taxa-de-conveniencia-e-legal-mesmo-que-o-ingresso-seja-retirado-na-bilheteria-do-evento.aspx,
  extracto del buscador; 403 al leer). Número del recurso (se cita REsp 1.632.928 en fuentes secundarias):
  **NO VERIFICADO**.
- Por analogía, una tarifa de servicio de la plataforma es defendible **si** el viajero conoce su valor y el total antes
  de contratar. La aplicación a una plataforma turística (no ticketing) **no está juzgada**: llevar al abogado.

### 2.3 Recargo por medio de pago (tarjeta) — punto de tensión

- La ley autoriza "diferenciação de preços"; el art. 5º-A solo habla de informar **descuentos**.
- **PROCON-SC** (https://www.procon.sc.gov.br/diferenciacao-de-preco-por-meio-de-pagamento-veja-o-que-pode-e-o-que-e-proibido/,
  extracto del buscador; la página dio error al leer, acceso 2026-12-05) lee que solo se admiten descuentos y que "é
  proibida a cobrança de um valor superior ao anunciado". **PROCON-ES** (https://procon.es.gov.br/praticas-comerciais-2)
  describe la diferenciación sin esa limitación. Texto íntegro de ambos: **NO VERIFICADO**.
- **Senacon** (19/01/2024) revocó la medida cautelar contra PagSeguro, Mercado Pago, Stone y PicPay por el "parcelado
  sem juros"; recomendó reforzar "políticas de informação e transparência aos consumidores".
  https://www.gov.br/mj/pt-br/assuntos/noticias/senacon-revoga-medida-cautelar-contra-empresas-de-pagamento (acceso
  2026-12-05). No hay nota técnica de Senacon específica sobre recargo con tarjeta: **NO VERIFICADO**.
- **Conclusión práctica**: anunciar como **precio de referencia el de tarjeta à vista** y mostrar Pix/débito como
  **descuento** ("desconto no Pix") cumple ambas lecturas. Un recargo que aparece **después** de elegir tarjeta es la
  forma más expuesta.

### 2.4 Riesgo específico de la etiqueta "participação no processamento"

- Si la línea se llama "processamento", su importe debe **corresponder al costo real del medio elegido**. Con Asaas el
  Pix cuesta R$ 0,99–1,99 fijo por transacción (§7), no 3 %: cobrar 1,5 % del total con Pix bajo esa etiqueta sería
  información incorrecta (CDC art. 6º III, 31) y podría leerse como "vantagem manifestamente excessiva" (art. 39 V).
- Alternativas seguras: (i) calcular la línea por medio de pago con la tarifa contratada real (gross-up, §7.3), o
  (ii) no llamarla "processamento" y fundirla en una única "Taxa de serviço" que varía por medio de pago, con el total
  por medio visible antes de elegir.

### 2.5 Reglas para el checkout (requisitos de producto)

1. **Antes de la selección del medio de pago**, mostrar para cada medio el **total final** (Pix, débito, crédito à vista,
   y cada número de cuotas). Prohibido mostrar solo la cuota (Dec. 5.903 art. 9º IV).
2. **Resumen antes de confirmar** (Dec. 7.962 art. 4º I) con líneas discriminadas en portugués (CDC art. 31; Dec.
   7.962 art. 2º IV):
   - `Valor da hospedagem` / `Valor do passeio` (precio del proveedor)
   - `Taxa de serviço Búzios Flow (12%)`
   - `Custo de processamento do pagamento — cartão de crédito` (solo si es costo real del medio; si no, fundir en la
     taxa de serviço)
   - `Desconto Pix` (si aplica)
   - `Total a pagar`
   - En cuotas: `N parcelas de R$ X — total parcelado R$ Y`, `Juros: Z% a.m. — CET W% a.a.`, `Total à vista: R$ V`
     (CDC art. 52 y 54-B; Dec. 5.903 art. 3º).
3. **El precio que se ve en la ficha y en el buscador** debe ser el total (o "a partir de R$ X, taxas incluídas") o
   indicar claramente que se suma la taxa de serviço; nada de cargos que aparezcan por primera vez en el último paso
   (*drip pricing*: riesgo por CDC art. 6º III, 31, 39 y EDcl REsp 1.737.428).
4. **Nada preseleccionado** que sume costo (seguros, extras).
5. **Política de cancelación** visible en el resumen, indicando si la taxa de serviço y la parte de procesamiento se
   reembolsan (pendiente C1; art. 49 CDC en `expediente-pendientes-juridicos.md` B8).
6. **Comprobante/recibo** con el mismo desglose, razón social, CNPJ y número de Cadastur de la plataforma (Lei
   11.771/2008 art. 34).
7. **Registro de evidencia**: guardar la cotización congelada mostrada (importe por línea, medio, versión de textos)
   para defender que la información fue previa.

## 3. Pregunta 2 — Reglas de marcas, arreglos BCB y contratos de pasarelas

- **Ley**: la cláusula de arreglo de pago que prohíba diferenciar precios por instrumento es nula (Lei 13.455 art. 1º
  parágrafo único; fuente arriba). Por lo tanto una regla de marca que prohíba el *surcharge* no sería exigible en Brasil.
- **Visa**: sus reglas públicas prohíben añadir montos sobre el precio normal "unless applicable laws or regulations
  expressly require that a Merchant be permitted to impose a surcharge" (Visa Rules, https://www.visa.com/en-us/support/visa-rules,
  extracto del buscador, acceso 2026-12-05). Texto regional LAC/Brasil: **NO VERIFICADO**.
- **Mastercard**: para países fuera de EE. UU./Canadá remite al manual regional y a la ley local
  (https://www.mastercard.com/us/en/business/support/merchant-surcharge-rules.html, extracto, acceso 2026-12-05).
  Capítulo 13 (LAC) para Brasil: **NO VERIFICADO**.
- **BCB, Res. BCB 150/2021 (anexo, con Res. BCB 522/2025)**: las reglas de arreglos deben vedar que credenciadores y
  subcredenciadores restrinjan o discriminen transacciones por emisor (art. 35-F); no se encontró en el texto una
  prohibición de diferenciar precios al usuario final. Fuente: API de normativos del BCB,
  https://www.bcb.gov.br/estabilidadefinanceira/exibenormativo?tipo=Resolu%C3%A7%C3%A3o%20BCB&numero=150 y
  …&numero=522 (texto leído vía `https://www.bcb.gov.br/api/conteudo/app/normativos/exibenormativo`, acceso 2026-12-05).
- **Mercado Pago**: la modalidad por defecto **"Parcelado Comprador"** suma los intereses de las cuotas al comprador;
  MP afirma que repasar la tasa de cuotas es lícito por la Lei 13.455 si el cliente ve el total antes de confirmar
  (blog oficial, https://www.mercadopago.com.br/blog/roteiro-atendimento-explicar-parcelamento-juros-taxas y artículos
  relacionados, extractos del buscador, acceso 2026-12-05). Contrato de uso con la cláusula exacta: **NO VERIFICADO**.
- **Asaas**: los términos de uso (https://central.ajuda.asaas.com/hc/pt-br/articles/32096847160859-Termos-e-Condi%C3%A7%C3%B5es-de-Uso)
  devolvieron 403; según el extracto oficial del buscador (acceso 2026-12-05) el cliente es el único responsable por
  contracargos (pueden debitarse de su cuenta) y la tarifa de gateway no se devuelve en reembolsos, cancelaciones o
  contracargos. Cláusula sobre repasar tarifas al pagador: **NO VERIFICADO**.
- **Stripe Brasil**: la guía de *surcharging* (docs.stripe.com/payments/surcharging) devolvió 404. Posición de Stripe
  sobre recargos en Brasil: **NO VERIFICADO**.
- **Pagar.me**: sin cláusula pública sobre repasse leída: **NO VERIFICADO**.

**Acción**: pedir a la pasarela elegida, por escrito, que confirme que se puede (a) cobrar precios distintos por medio
de pago y (b) mostrar una línea de costo de procesamiento. Es práctica habitual en cuotas ("juros repassados"); para
crédito à vista no hay confirmación pública.

## 4. Pregunta 3 — Intermediación de pagos y Banco Central

### 4.1 Marco

- **Lei 12.865/2013, art. 6º, III**: es institución de pago la persona jurídica que, adhiriendo a arreglos, ejerce entre
  otras: "c) gerir conta de pagamento", "e) credenciar a aceitação de instrumento de pagamento", "f) executar remessa
  de fundos". **Art. 6º §4**: no alcanza a arreglos e instituciones que, según criterios del BCB, por volumen, alcance y
  naturaleza "não forem capazes de oferecer risco ao normal funcionamento das transações de pagamentos de varejo".
  **Art. 12**: los recursos en cuentas de pago son patrimonio separado de la institución.
  https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2013/lei/l12865.htm (acceso 2026-12-05).
- **Res. BCB 80/2021** (versión 8): el emisor pós-pago o credenciador "deve solicitar autorização para funcionamento
  quando alcançar movimentação financeira superior a R$500.000.000,00" en alguna de esas modalidades. Fuente: texto vía
  API BCB (arriba), acceso 2026-12-05. Para gestión de cuentas de pago de terceros (emisor de moneda electrónica) el
  umbral de transición citado es R$ 500 millones / R$ 50 millones; **aplicación vigente a un entrante nuevo: confirmar
  con abogado**.
- **Res. BCB 150/2021, art. 2º IX (redacción Res. BCB 522 de 10/11/2025)**: subcredenciador es quien "habilita,
  exclusivamente, usuário final recebedor" sin liquidar como acreedor ante el emisor. **Art. 30 §5º-A**: es
  **obligatoria la participación de los subcredenciadores en la liquidación centralizada** (como receptor de flujos y
  como pagador a los recebedores). **Res. BCB 522 revocó el §6º** que eximía a subcredenciadores con menos de R$ 500
  millones en 12 meses de la parte de pagador, y da 180 días a los instituidores para adecuar reglamentos (acceso
  2026-12-05, mismas fuentes).

### 4.2 Lectura para Búzios Flow

- **Si Búzios cobra en su cuenta y después transfiere a los proveedores** (retiene saldo, decide cuándo repasa, muestra
  saldos en la app), la actividad se acerca a "gerir conta de pagamento" / "remessa de fundos" o a subcredenciamento, y
  además mezcla fondos de terceros con los propios (riesgo fiscal y concursal). Con la Res. BCB 522/2025 el papel de
  subcredenciador exige integrarse a la liquidación centralizada mediante una liquidante: **inviable para una startup**.
- **Si la pasarela es una institución de pago autorizada y el split acredita directamente la cuenta (subcuenta/wallet)
  del proveedor en esa institución**, quien gestiona cuentas y liquida es la pasarela; Búzios presta un servicio de
  intermediación y recibe su parte como otro recebedor. Es la estructura habitual de marketplaces y la más segura.
- **Asaas**: institución de pago autorizada por el BCB desde 2021 como emisor de moneda electrónica y de instrumento
  pós-pago (blog oficial https://blog.asaas.com/instituicao-de-pagamento/ y prensa, extractos, acceso 2026-12-05;
  lista oficial del BCB no consultada: **NO VERIFICADO**). En Asaas la cobranza queda en la cuenta que la crea
  (Búzios) y el split reparte a subcuentas por `walletId` sobre el `netValue` (ver `comparativa-pasarelas-brasil.md`,
  AS3/AS4, leído 2026-12-04).
- **Mercado Pago marketplace**: el proveedor es el vendedor (cuenta MP propia vía OAuth) y Búzios cobra
  `marketplace_fee`/`application_fee` (MP3/MP4, leído 2026-12-04). Menor exposición regulatoria y fiscal para Búzios,
  pero cambia el modelo (el proveedor emite y responde por la venta).
- **Stripe Connect BR**: cuentas conectadas con KYC propio; la plataforma responde ante Stripe por las conectadas en
  modalidades custom/express (ST5–ST7, leído 2026-12-04).

### 4.3 Recomendación

1. Split nativo de una institución de pago autorizada; cada proveedor con **subcuenta/cuenta propia con KYC** en la
   pasarela; el repasse lo ejecuta la pasarela en el momento del pago (o en la fecha programada por la pasarela).
2. Búzios **no** mantiene saldos de proveedores ni de viajeros, no ofrece "carteira" ni créditos canjeables en la app.
3. Contrato con el proveedor que diga que Búzios **intermedia** y que los fondos del proveedor son liquidados por la
   institución de pago.
4. Pedir a la pasarela confirmación escrita de que el esquema no convierte a Búzios en subcredenciador. Llevar al
   abogado la pregunta del §4.1.

## 5. Pregunta 4 — Impuestos

### 5.1 ISS (hoy)

- **LC 116/2003**: ítem **9.02** "Agenciamento, organização, promoção, intermediação e execução de programas de
  turismo, passeios, viagens, excursões, hospedagens e congêneres"; ítem **10.05** intermediación de bienes "não
  abrangidos em outros itens"; ítem 9.01 hospedaje (lo factura la pousada). Base: "o preço do serviço" (art. 7º);
  alícuota mínima 2 % (art. 8º-A) y máxima 5 % (art. 8º II); se debe en el establecimiento del prestador (art. 3º caput).
  https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp116.htm (acceso 2026-12-05).
- **Armação dos Búzios**: 9.01 **5 %**, 9.02 **5 %**, 10.05 **3 %**, según los parámetros municipales del Sistema
  Nacional NFS-e (API ADN, volcado 05–06/11/2026) publicados en https://buscadorncm.com.br/iss/rj/armacao-dos-buzios
  (fuente secundaria que replica datos oficiales; acceso 2026-12-05). La API oficial exige certificado (HTTP 403):
  **NO VERIFICADO en fuente oficial**. Ley municipal citada en foros: LC municipal 22/2009 (**NO VERIFICADO**).
- Lectura: la intermediación de hospedaje, passeios y excursiones encaja en **9.02 (5 %)**. Intermediación de entradas
  de discotecas/eventos podría clasificarse distinto (10.05 u otro): **contador**. El ISS se debe al municipio donde
  esté el **establecimiento de Búzios Flow**, no necesariamente Búzios.

### 5.2 Qué es ingreso de la plataforma

| Concepto | ¿Ingreso propio? | Comentario |
|---|---|---|
| Taxa de serviço al viajero | Sí | NFS-e de Búzios al viajero |
| Comisión al proveedor | Sí | NFS-e de Búzios al proveedor |
| "Participação no processamento" del viajero | **Sí** (es parte del precio del servicio que Búzios cobra) | La tarifa de la pasarela es un **costo** deducible, pero el ingreso tributa: ISS + PIS/COFINS + IRPJ/CSLL (o DAS). La plataforma termina absorbiendo los impuestos sobre esta línea |
| 50 % de procesamiento descontado al proveedor | Depende de la estructura | Si Búzios paga la tarifa (cuenta que cobra, caso Asaas) y la recupera del repasse, el recupero es remuneración de la intermediación (ingreso). Si la pasarela descuenta la tarifa de la parte del proveedor (caso MP), no pasa por Búzios. **Contador** |
| Precio del proveedor (repassado) | No, si se documenta como de terceros | Ver Cosit 170/2021 abajo |

- **Solução de Consulta Cosit nº 170/2021** (27/09/2021, DOU 04/10/2021): sobre receita bruta y precio del servicio para
  IRPJ, CSLL, PIS y COFINS en intermediación/marketplace. Ficha oficial:
  http://normas.receita.fazenda.gov.br/sijut2consulta/link.action?idAto=120856&visao=relacional (página dinámica, no se
  pudo leer el texto). Según fuentes secundarias (p. ej. https://www.migalhas.com.br/depeso/356011/a-solucao-de-consulta-cosit-70-21-e-a-tributacao-do-marketplace),
  los valores que solo transitan y pertenecen a terceros no integran la receita bruta; exige contrato y documentos
  fiscales por operación. **Texto de la ementa: NO VERIFICADO.**
- **Simples Nacional vs Lucro Presumido**: la agencia en Simples tributaría solo su comisión en operación por cuenta
  ajena según opiniones secundarias (foro Contábeis, 2015); norma expresa en la Res. CGSN 140/2018 consolidada (con
  Res. CGSN 190/2026, que cambió el reconocimiento de receita a la emisión del documento fiscal):
  **NO VERIFICADO**. Si la plataforma tributara el bruto, el modelo no es viable: **decisión de contador antes del
  lanzamiento**.
- **Orden de magnitud** (ilustrativo, **no verificado con contador**): en Lucro Presumido sobre servicios, ISS 5 % +
  PIS/COFINS 3,65 % + IRPJ/CSLL sobre presunción de 32 % ≈ 16–17 % del ingreso propio; en Simples Anexo III la tasa
  efectiva inicial ronda 6 %. Aplicado a la línea de procesamiento del viajero, Búzios perdería ese porcentaje de lo
  que recupera.

### 5.3 NFS-e

- Búzios emite NFS-e por **su** servicio: al viajero (taxa de serviço + procesamiento) y al proveedor (comisión). La
  emisión por transacción es lo más simple de conciliar; una NFS-e mensual consolidada al proveedor es posible si el
  municipio lo admite (**contador**).
- El proveedor (pousada, barco) emite su propio documento fiscal al viajero por el precio de su servicio. Con proveedores
  MEI o persona física esto no siempre ocurre: ver riesgo IBS/CBS abajo.
- Búzios aparece en el Sistema Nacional NFS-e (los parámetros municipales citados provienen de esa base).

### 5.4 Reforma tributaria (IBS/CBS, LC 214/2025)

- **Art. 22**: las plataformas digitales "são responsáveis pelo pagamento do IBS e da CBS relativos às operações …
  realizadas por seu intermédio"; con proveedor residente, **solidariamente** cuando la plataforma no informe lo del §5º
  o cuando el proveedor sea contribuyente (aunque no inscrito) y "não emita documento fiscal eletrônico no valor da
  operação" (redacción de la LC 227/2026). **§1º**: es plataforma digital la que intermedia operaciones no presenciales
  y controla cobranza, pago, términos o entrega — Búzios controla cobranza y pago. **§13**: puede optar por ser
  sustituta tributaria con anuencia del proveedor. **Art. 23**: la plataforma debe inscribirse en el cadastro de IBS/CBS
  "no regime regular". https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm (acceso 2026-12-05, primeros
  100.000 caracteres).
- **Agencias de turismo**: base = valor de la operación "deduzidos os valores repassados para os fornecedores
  intermediados", con reducción de 40 % de alícuotas (como hotelaria), arts. 288–289 según fuentes secundarias
  (https://modeloinicial.com.br/lei/LCP-214-2025/agencias-turismo-@__I_V_VII_IV,
  https://taxup.com.br/solucoes/reforma-tributaria/bares-restaurantes-hotelaria/). El lector no alcanzó ese tramo del
  texto oficial: **NO VERIFICADO** (número de artículo y redacción).
- **2026 es año de prueba**: CBS 0,9 % e IBS 0,1 %, dispensa de recolhimento para quien emita documentos con los campos
  vigentes; obligatoriedad de campos desde agosto de 2026; Simples/MEI no obligados en 2026.
  https://www.gov.br/receitafederal/pt-br/assuntos/noticias/2025/dezembro/comunicado-conjunto y
  https://www.gov.br/receitafederal/pt-br/assuntos/noticias/2026/abril/reforma-tributaria-receita-federal-esclarece--que-nao-ha-aplicacao-de-multas-antes-de-90-dias-apos-a-publicacao-do-regulamento
  (extractos del buscador, acceso 2026-12-05). Calendario 2027+ (CBS plena): confirmar con contador.
- **Implicación de producto**: desde 2027 Búzios debería **exigir y registrar el documento fiscal del proveedor por
  cada reserva** (o asumir la sustitución tributaria), y compartir la información del §5º; si no, responde
  solidariamente por el IBS/CBS del proveedor. El sentido de "inscribirse en régimen regular" para una plataforma
  optante del Simples: **contador**.

## 6. Pregunta 5 — Turismo

- **Lei 11.771/2008** (con Lei 14.978/2024), https://www.planalto.gov.br/ccivil_03/_ato2007-2010/2008/lei/l11771.htm
  (acceso 2026-12-05):
  - Art. 21: son prestadores de servicios turísticos, entre otros, meios de hospedagem, **agências de turismo**,
    transportadoras turísticas, organizadoras de eventos.
  - Art. 22: "Os prestadores de serviços turísticos estão obrigados ao cadastro no Ministério do Turismo"; validez de
    dos años; solo los registrados pueden ofrecer servicios turísticos o actuar como intermediarios.
  - **Art. 27**: "Considera-se agência de turismo a pessoa jurídica que exerce a atividade econômica de intermediação
    remunerada" entre proveedores y consumidores; §2º: su remuneración son comisiones de proveedores y consumidores y
    eventual taxa de serviço. **El modelo de Búzios (taxa al viajero + comisión al proveedor) coincide con esta
    definición.**
  - Art. 34: mencionar el número de Cadastur "em qualquer forma de divulgação e promoção", exhibir certificado y canal
    de reclamos, cumplir CDC, aviso contra explotación sexual infantil.
  - Art. 36: sanciones de advertencia, multa (R$ 350 a R$ 1.000.000), interdicción y cancelación del registro.
- **Obligaciones para la app**: Cadastur de Búzios Flow como agência de turismo; número de Cadastur en ficha de tienda,
  pie de la app, términos y recibos; aviso del art. 34; verificar Cadastur de los proveedores que lo requieran (pousadas
  como meios de hospedagem; transporte turístico) — ya listado como B10. CNAE adecuado (p. ej. agências de viagens):
  **contador**.
- **Responsabilidad**: como agencia/intermediaria, la plataforma integra la cadena de proveedores ante el consumidor
  (CDC); alcance concreto: **abogado** (B1).
- **Tasas municipales**: Búzios cobra la **Taxa de Preservação Ambiental (TPA)** a vehículos (no la recauda una
  plataforma). El proyecto de **Taxa de Turismo Sustentável** (R$ 14,80 por visitante) fue archivado a pedido del
  alcalde (Diário do Rio, 22/11/2025,
  https://diariodorio.com/prefeito-de-buzios-solicita-arquivamento-de-projeto-que-estabeleceria-taxa-para-visitantes-na-cidade/,
  acceso 2026-12-05). Estado oficial en la Câmara/Prefeitura: **NO VERIFICADO**.

## 7. Pregunta 6 — Bases y tarifas de las pasarelas

### 7.1 Tabla (precios de lista, sin negociar)

| Pasarela | Base de la tarifa | Pix | Débito | Crédito à vista | Cuotas | Liquidación / anticipo | Reembolso | Contracargo |
|---|---|---|---|---|---|---|---|---|
| **Asaas** | Bruto ("Taxa fixa sobre o valor total"); split sobre `netValue` | R$ 1,99 lista / R$ 0,99 destacado, fijo | 1,89 % + R$ 0,35 | Promo 3 meses "a partir de" 1,99 % + R$ 0,49; estándar 2,99 % + R$ 0,49 (**parcial**) | 2–6x 3,49 %, 7–12x 3,99 %, 13–21x 4,29 % (+R$ 0,49) (**parcial**) | Tarjeta D+32 (una cuota cada 32 días); anticipo desde 1,25 %/mes con análisis | Estorno sin costo; tarifa de gateway no se devuelve (términos); en reembolso total la tarifa vuelve, en parcial no (artículo de ayuda) — **contradictorio, confirmar** | Costo del cliente; importe de la tarifa **NO VERIFICADO**; >1 % de contracargos puede dar tarifas extra |
| **Mercado Pago** (Link de pagamento) | Bruto | 0,99 % | **NO VERIFICADO** | 4,98 % na hora; 4,48 % 14 días; 3,99 % 30 días | "Parcelado Comprador" (intereses al comprador) o absorbido 2x 2,53 % … 12x 17,28 % | Según plazo elegido | **NO VERIFICADO** | **NO VERIFICADO** |
| **Stripe BR** | Bruto | 1,19 % | No ofrece débito local | 3,99 % + R$ 0,39; internacional +2 % | Brasil **NO VERIFICADO** | Pix hasta T+2; tarjeta **NO VERIFICADO** | Sin tarifa, pero tarifas de procesamiento "não são devolvidas" | R$ 55 por disputa; R$ 55 respuesta (se devuelve si gana) |
| **Pagar.me** Essencial | Bruto (%) | 0,99 % | **NO VERIFICADO** | 4,19 % | 6x 13,63 %; 12x 20,95 % | ~2 días (nuevos hasta 30 días) | **NO VERIFICADO** | **NO VERIFICADO**; split con flag `liable` solo en plan Flex |
| **Efí** | Bruto | 1,19 % | — | 3,49 % | 2–6x 3,99 %, 7–12x 4,39 % | Hasta 31 días | **NO VERIFICADO** | **NO VERIFICADO** |

Fuentes: Asaas https://www.asaas.com/precos-e-taxas y https://www.asaas.com/cobranca-cartao (acceso 2026-12-05);
tabla estándar de crédito y cuotas de Asaas y Mercado Pago/Efí/Stripe Connect: `docs/pagos/comparativa-pasarelas-brasil.md`
(AS1/AS8, MP1, EF1; leído 2026-12-04); términos y ayuda de Asaas (extractos oficiales del buscador, acceso 2026-12-05);
Stripe https://stripe.com/br/pricing (acceso 2026-12-05); Pagar.me https://pagar.me/ofertas (acceso 2026-12-05).
Mercado Pago custos-e-tarifas devolvió 403: tarifas de Checkout Pro/API **NO VERIFICADO**.

### 7.2 Hallazgos que cambian el modelo

1. **El 3 % de referencia no es el costo real en Pix ni en cuotas.** En Asaas: Pix ≈ R$ 1 fijo; crédito à vista ≈
   3,0 % + R$ 0,49; cuotas hasta ~4,3 % + R$ 0,49, **más** el costo de anticipo si el proveedor quiere cobrar antes de
   D+32 (1,25 %/mes por cada mes anticipado). En Mercado Pago, cuotas con intereses al comprador superan 17 % en 12x.
   La línea de procesamiento debe calcularse por medio y por número de cuotas.
2. **Gross-up obligatorio**: la tarifa se aplica sobre el total cobrado, que incluye la propia línea de procesamiento.
3. **No recuperables**: tarifas en reembolso parcial (Asaas) o cualquier reembolso (Stripe), anticipo (Asaas) y
   tarifas de disputa. Si la política reembolsa al viajero su "participação no processamento", la plataforma pierde
   ese importe: definir en C1 que esa línea no es reembolsable salvo cancelación del proveedor (y validarlo con el
   abogado por CDC art. 51).
4. **Contracargos**: en Asaas los asume la cuenta que cobra (Búzios). Retener el repasse del proveedor hasta la fecha
   del servicio o incluir en el contrato el recupero de contracargos.

### 7.3 Fórmula de gross-up (para la cotización congelada)

Con `S` = precio del proveedor, `F` = taxa de serviço, `r` = tarifa porcentual real del medio, `f` = tarifa fija real
del medio, y la mitad del costo al viajero:

```
T = (S + F + f/2) / (1 − r/2)          total cobrado al viajero
P_viajero = T − S − F                  línea "custo de processamento"
Tarifa pasarela = r·T + f
P_proveedor = Tarifa pasarela − P_viajero
Repasse proveedor = S − comisión − P_proveedor
Neto Búzios = F + comisión             (antes de impuestos)
```

Ejemplo, hospedaje R$ 1.000, taxa 12 %, comisión 10 %, crédito à vista con el 3 % de referencia (`f` = 0):
T = 1.120 / 0,985 = **R$ 1.137,06**; P_viajero = R$ 17,06; tarifa = R$ 34,11; P_proveedor = R$ 17,05; repasse =
R$ 882,95; neto Búzios = R$ 220,00. Con Asaas estándar (2,99 % + R$ 0,49): T = R$ 1.137,25, P_viajero = R$ 17,25.
Con Pix Asaas (R$ 0,99 fijo): P_viajero = R$ 0,50. **Después de impuestos**, Búzios paga ISS/PIS/COFINS/IR sobre los
R$ 17,06 cobrados al viajero (§5.2).

## 8. Condiciones concretas que el producto debe cumplir

**Checkout y textos (pt-BR)**

1. Total final por medio de pago visible **antes** de elegir el medio y de nuevo en el resumen.
2. Etiquetas: `Taxa de serviço Búzios Flow`, `Custo de processamento do pagamento` (solo con costo real del medio),
   `Desconto Pix`, `Total a pagar`, `Total à vista`, `N parcelas de R$ X (total R$ Y; juros Z% a.m.; CET W% a.a.)`.
3. Precio de ficha/buscador con taxas incluidas o advertencia explícita; ningún cargo nuevo en el último paso.
4. Precio de referencia = tarjeta à vista; Pix/débito como descuento.
5. Resumen del contrato y política de cancelación antes de pagar; recibo con mismo desglose, razón social, CNPJ y Cadastur.
6. Guardar la cotización mostrada (líneas, medio, tarifa aplicada, versión) como evidencia.

**Pagos**

7. Split nativo en institución de pago autorizada; subcuenta con KYC por proveedor; sin saldos propios de terceros.
8. Cálculo de la línea de procesamiento por medio y cuotas con la tarifa **contratada** (tabla en base de datos, no
   constante de 3 %), con gross-up y redondeo a centavos favorable al viajero.
9. Repasse retenido hasta la fecha del servicio o cláusula de recupero de contracargos y reembolsos.

**Fiscal**

10. Contrato de intermediación con cada proveedor (comisión, procesamiento, contracargos, emisión fiscal del proveedor).
11. NFS-e de Búzios por su parte (viajero y proveedor) con discriminación del servicio intermediado y de los valores
    repassados a terceros.
12. Desde 2027: registrar el documento fiscal del proveedor por reserva o evaluar la sustitución tributaria (LC 214
    art. 22 §13).

**Turismo**

13. Cadastur de Búzios Flow; número visible en tiendas, app, términos y recibos; aviso del art. 34.

## 9. Riesgos ordenados

| # | Riesgo | Prob. | Impacto | Mitigación |
|---|---|---|---|---|
| 1 | Tributación del bruto (si no se documenta como intermediación o si el régimen elegido no lo permite) | Media | Muy alto (hace inviable el margen) | Contador antes de facturar; contratos y NFS-e del proveedor; Cosit 170/2021 |
| 2 | Línea "processamento" que no refleja el costo real (3 % fijo con Pix) → PROCON/acción colectiva | Alta si se implementa tal cual | Alto | Calcular por medio o fundir en taxa de serviço |
| 3 | Drip pricing / total no visible antes de elegir medio | Media | Alto (devolución de tarifas, multas CDC) | Reglas §2.5 |
| 4 | Recargo con tarjeta leído como prohibido (lectura PROCON-SC) | Media | Medio | Precio de referencia tarjeta + descuento Pix |
| 5 | Custodia de fondos de terceros → actividad de pago sin autorización / subcredenciador con liquidación centralizada | Baja con split; alta sin split | Muy alto | §4.3 |
| 6 | Responsabilidad solidaria IBS/CBS (2027+) por proveedores que no emiten documento | Alta con MEI/PF | Medio–alto | Exigir documento fiscal; sustitución; filtrar proveedores |
| 7 | Contracargos y reembolsos parciales con tarifa no recuperable | Media | Medio | Retención del repasse; política C1 |
| 8 | Falta de Cadastur / número no publicado | Media | Medio (multa, cancelación) | Registro antes del lanzamiento |
| 9 | "Plataforma absorbe 0 %" incumplido por impuestos sobre la línea del viajero | Cierta | Bajo–medio | Aceptar o incluir impuestos en el gross-up (y revisar etiqueta) |
| 10 | Cuotas con intereses al comprador sin información de crédito (CDC 52/54-B) | Media | Medio | Usar checkout de la pasarela que muestre CET, o no ofrecer cuotas con intereses |

## 10. Para confirmar con abogado o contador brasileño

**Abogado**

1. Licitud de la taxa de serviço en plataforma turística por analogía con EDcl REsp 1.737.428 y Tema 938; posición
   vigente de PROCON-RJ y Senacon sobre recargo con tarjeta vs descuento.
2. Si "participação no processamento" como línea separada es aceptable y con qué cálculo; si puede no reembolsarse.
3. Que el split con subcuentas en una institución de pago no convierta a Búzios en institución de pago ni
   subcredenciador (Lei 12.865 art. 6º; Res. BCB 80 y 150 con Res. BCB 522/2025).
4. Calificación como agência de turismo, Cadastur y alcance de responsabilidad solidaria ante el consumidor.
5. Cláusulas del contrato con proveedores (comisión, procesamiento, contracargos, retención, emisión fiscal).
6. Obligaciones de información de crédito si se ofrece "parcelado comprador".
7. Texto regional Brasil de Visa/Mastercard y cláusulas de la pasarela elegida sobre repasse de tarifas.

**Contador**

8. Régimen (Simples Anexo III vs Lucro Presumido) y si el bruto repassado queda fuera de la receita en cada régimen.
9. Ítem LC 116 (9.02 vs 10.05) por categoría, alícuota vigente en el municipio del establecimiento (Búzios 5 % / 3 %
   según NFS-e Nacional, no verificado en fuente oficial) y NFS-e por transacción o mensual.
10. Tratamiento del 50 % de procesamiento descontado al proveedor y de la línea cobrada al viajero.
11. LC 214/2025: arts. 22–23 (plataforma digital, inscripción en régimen regular siendo Simples), régimen específico
    de agencias de turismo (arts. 288–289, redacción oficial) y calendario 2027.
12. CNAE y obligaciones accesorias (Cadastur, NFS-e Nacional, campos IBS/CBS desde agosto de 2026).

**Pasarela (por escrito)**

13. Tarifa estándar contratada por medio/cuotas, tarifa de contracargo, devolución de tarifa en reembolso total/parcial,
    permiso para mostrar costo de procesamiento al comprador, y que el split no implique subcredenciamento.

## 11. Fuentes no leídas o bloqueadas (transparencia)

- STJ (notícias, informativos): HTTP 403; se usaron extractos oficiales del buscador.
- Asaas términos y ayuda (central.ajuda.asaas.com): 403; extractos del buscador.
- Mercado Pago custos-e-tarifas y blog de costos: 403.
- Stripe surcharging: 404.
- PROCON-SC: error de cabecera HTTP.
- Receita Federal SIJUT (Cosit 170/2021): página dinámica sin texto.
- API oficial de parámetros municipales NFS-e: requiere certificado (403).
- LC 214/2025 en planalto.gov.br: el lector solo devolvió hasta el art. 233; arts. 288–289 sin lectura oficial.
