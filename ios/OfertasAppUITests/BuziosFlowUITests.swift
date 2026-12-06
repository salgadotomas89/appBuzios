import XCTest

// Pruebas de interfaz de Búzios Flow contra el laboratorio (scripts/lab/insforge-lab.sh up + scripts/lab/seed-ui.mjs),
// ejecutadas con scripts/ios/ui-tests.sh. La app se compila con BUZIOS_ENV_FILE apuntando al laboratorio; nunca
// contra buziosflow. Los datos de acceso de las cuentas sembradas llegan por variables TEST_RUNNER_UI_* y no se
// imprimen. Los métodos se ejecutan en orden alfabético y comparten la cuenta de turista creada en test01.
final class BuziosFlowUITests: XCTestCase {
  static var travelerEmail = ""
  static var travelerPassword = ""
  static var reservationId = ""
  var app: XCUIApplication!
  let env = ProcessInfo.processInfo.environment

  override func setUp() {
    continueAfterFailure = false
    app = XCUIApplication()
    app.launch()
    XCTAssertTrue(app.staticTexts["BÚZIOS FLOW"].waitForExistence(timeout: 30), "la app no arrancó")
    if app.buttons["Español"].exists { app.buttons["Español"].tap() }
  }

  // MARK: - Ayudas

  func attach(_ name: String) {
    let shot = XCTAttachment(screenshot: app.screenshot())
    shot.name = name
    shot.lifetime = .keepAlways
    add(shot)
    let tree = XCTAttachment(string: app.debugDescription)
    tree.name = "\(name)-tree"
    tree.lifetime = .keepAlways
    add(tree)
  }

  func element(_ label: String) -> XCUIElement {
    let predicate = NSPredicate(format: "label == %@", label)
    return app.descendants(matching: .any).matching(predicate).firstMatch
  }

  func elementStarting(_ prefix: String) -> XCUIElement {
    let predicate = NSPredicate(format: "label BEGINSWITH %@", prefix)
    return app.descendants(matching: .any).matching(predicate).firstMatch
  }

  @discardableResult
  func waitFor(_ target: XCUIElement, _ timeout: TimeInterval = 20, _ what: String = "") -> XCUIElement {
    XCTAssertTrue(target.waitForExistence(timeout: timeout), "no apareció: \(what.isEmpty ? target.debugDescription : what)")
    return target
  }

  func see(_ label: String, _ timeout: TimeInterval = 20) { waitFor(element(label), timeout, label) }
  func seeStarting(_ prefix: String, _ timeout: TimeInterval = 20) { waitFor(elementStarting(prefix), timeout, prefix) }

  // Hay pantallas superpuestas (el portal es un modal sobre «Mi cuenta»): se toca el elemento visible.
  func visible(_ label: String) -> XCUIElement {
    let matches = app.descendants(matching: .any).matching(NSPredicate(format: "label == %@", label))
    for index in stride(from: matches.count - 1, through: 0, by: -1) {
      let candidate = matches.element(boundBy: index)
      if candidate.isHittable { return candidate }
    }
    return matches.element(boundBy: max(matches.count - 1, 0))
  }

  func tap(_ label: String, _ timeout: TimeInterval = 20) {
    waitFor(element(label), timeout, label)
    var target = visible(label)
    if !target.isHittable {
      scrollTo(target)
      target = visible(label)
    }
    target.tap()
  }

  func scrollTo(_ target: XCUIElement) {
    var tries = 0
    while !target.isHittable && tries < 12 {
      app.swipeUp(velocity: .slow)
      tries += 1
    }
  }

  func field(_ placeholder: String) -> XCUIElement {
    let predicate = NSPredicate(format: "placeholderValue == %@ OR label == %@", placeholder, placeholder)
    for query in [app.secureTextFields.matching(predicate), app.textFields.matching(predicate)] {
      for index in stride(from: query.count - 1, through: 0, by: -1) where query.element(boundBy: index).isHittable {
        return query.element(boundBy: index)
      }
    }
    let secure = app.secureTextFields.matching(predicate)
    return secure.count > 0 ? secure.element(boundBy: secure.count - 1) : app.textFields.matching(predicate).element(boundBy: max(app.textFields.matching(predicate).count - 1, 0))
  }

  func type(_ placeholder: String, _ text: String) {
    let target = waitFor(field(placeholder), 20, placeholder)
    scrollTo(target)
    // Toque en el borde derecho: el cursor queda al final y se puede borrar el valor anterior entero.
    target.coordinate(withNormalizedOffset: CGVector(dx: 0.97, dy: 0.5)).tap()
    if let current = target.value as? String, !current.isEmpty, current != placeholder {
      target.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: current.count + 2))
    }
    // A la velocidad de XCUITest los TextInput controlados de React Native pierden teclas mientras se re-renderiza
    // el formulario: se escribe carácter a carácter y se comprueba el valor (salvo en campos seguros).
    for character in text {
      target.typeText(String(character))
      Thread.sleep(forTimeInterval: 0.04)
    }
    if target.elementType == .textField, let value = target.value as? String {
      XCTAssertEqual(value, text, "texto mal escrito en \(placeholder)")
    }
  }

  func dismissKeyboard() {
    if app.keyboards.count > 0 { app.toolbars.buttons.firstMatch.exists ? app.toolbars.buttons.firstMatch.tap() : app.swipeDown(velocity: .slow) }
  }

  func goAccount() { app.buttons["Mi cuenta"].tap() }

  func signIn(_ email: String, _ password: String) {
    goAccount()
    if element("Salir").waitForExistence(timeout: 3) { signOut() }
    type("Correo", email)
    type("Contraseña", password)
    tap("Iniciar sesión")
    seeStarting("Sesión autenticada", 30)
    dismissSystemSheets()
  }

  // iOS ofrece guardar la contraseña tras iniciar sesión; no forma parte de la app.
  func dismissSystemSheets() {
    let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    for _ in 0..<3 {
      for label in ["Ahora no", "Not Now", "Agora não"] {
        for source in [app.buttons[label], springboard.buttons[label]] where source.exists {
          source.tap()
          return
        }
      }
      Thread.sleep(forTimeInterval: 1)
    }
  }

  // Cambia de pestaña y confirma que llegó (una hoja del sistema puede tragarse el toque).
  func goTab(_ tab: String, until marker: XCUIElement) {
    for _ in 0..<3 {
      app.buttons.matching(NSPredicate(format: "label == %@", tab)).element(boundBy: app.buttons.matching(NSPredicate(format: "label == %@", tab)).count - 1).tap()
      if marker.waitForExistence(timeout: 5) { return }
      dismissSystemSheets()
    }
    XCTFail("no se abrió la pestaña \(tab)")
  }

  func signOut() {
    tap("Salir")
    see("Iniciar sesión")
  }

  // Último código de 6 dígitos que Mailpit recibió para ese correo, más nuevo que `after` mensajes.
  func mailCode(to email: String, after count: Int) -> String {
    let base = env["UI_MAILPIT"] ?? "http://127.0.0.1:47025"
    for _ in 0..<80 {
      if let search = getJSON("\(base)/api/v1/search?query=\(query(email))"),
         let total = search["messages_count"] as? Int, total > count,
         let messages = search["messages"] as? [[String: Any]], let id = messages.first?["ID"] as? String,
         let message = getJSON("\(base)/api/v1/message/\(id)"), let text = message["Text"] as? String,
         let range = text.range(of: "\\b\\d{6}\\b", options: .regularExpression) {
        return String(text[range])
      }
      Thread.sleep(forTimeInterval: 0.25)
    }
    XCTFail("no llegó el código a Mailpit")
    return ""
  }

  func mailCount(to email: String) -> Int {
    let base = env["UI_MAILPIT"] ?? "http://127.0.0.1:47025"
    return (getJSON("\(base)/api/v1/search?query=\(query(email))")?["messages_count"] as? Int) ?? 0
  }

  func query(_ email: String) -> String {
    "to:\"\(email)\"".addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? ""
  }

  func getJSON(_ url: String) -> [String: Any]? {
    guard let target = URL(string: url) else { return nil }
    var result: [String: Any]?
    let done = DispatchSemaphore(value: 0)
    URLSession.shared.dataTask(with: target) { data, _, _ in
      if let data = data { result = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] }
      done.signal()
    }.resume()
    _ = done.wait(timeout: .now() + 10)
    return result
  }

  func shot(_ name: String) {
    let image = XCTAttachment(screenshot: app.screenshot())
    image.name = name
    image.lifetime = .keepAlways
    add(image)
  }

  // MARK: - Flujos

  func test01RegisterAndVerifyEmail() {
    let run = env["UI_RUN"] ?? "x"
    let email = "ui-turista-\(run)-\(Int(Date().timeIntervalSince1970) % 100000)@lab.buziosflow.test"
    let password = "Lab-\(UUID().uuidString.prefix(12))"
    goAccount()
    if element("Salir").waitForExistence(timeout: 3) { signOut() }
    type("Nombre", "Ana UI")
    type("Correo", email)
    type("Contraseña", password)
    let before = mailCount(to: email)
    tap("Crear cuenta de turista")
    waitFor(field("Código de verificación (6 dígitos)"), 30, "campo del código")
    shot("registro-codigo")
    type("Código de verificación (6 dígitos)", mailCode(to: email, after: before))
    tap("Verificar correo")
    seeStarting("Sesión autenticada", 30)
    dismissSystemSheets()
    shot("registro-verificado")
    BuziosFlowUITests.travelerEmail = email
    BuziosFlowUITests.travelerPassword = password
  }

  func test02SignOutAndSignInAgain() {
    try? XCTSkipIf(BuziosFlowUITests.travelerEmail.isEmpty, "sin cuenta de test01")
    goAccount()
    if element("Salir").waitForExistence(timeout: 5) { signOut() }
    type("Correo", BuziosFlowUITests.travelerEmail)
    type("Contraseña", "contraseña-equivocada")
    tap("Iniciar sesión")
    see("Correo o contraseña incorrectos.", 20)
    signIn(BuziosFlowUITests.travelerEmail, BuziosFlowUITests.travelerPassword)
    see("Sesión autenticada · turista")
    shot("sesion-turista")
  }

  func test03NavigationCatalogSearchAndAvailability() {
    goTab("Inicio", until: element("Elige tu plan"))
    see("Elige tu plan")
    shot("inicio")
    elementStarting("Barcos,").tap()
    waitFor(elementStarting("Passeio de escuna Mar Azul"), 20, "excursión en barco")
    XCTAssertFalse(elementStarting("Pousada Mar Azul suíte").exists, "el filtro Barcos muestra alojamientos")
    shot("explorar-barcos")
    tap("Todas")
    type("Buscar por nombre o lugar", "suíte")
    waitFor(elementStarting("Pousada Mar Azul suíte"), 20, "alojamiento buscado")
    XCTAssertFalse(elementStarting("Passeio de escuna Mar Azul").exists, "la búsqueda no filtra")
    shot("buscar-alojamiento")
    elementStarting("Pousada Mar Azul suíte").tap()
    see("Cupo publicado por el proveedor")
    see("R$ 420,00")
    see("Ofrecido por Pousada Mar Azul UI")
    see("OFERTA PUBLICADA POR EL PROVEEDOR")
    shot("detalle-alojamiento")
  }

  func test04BookPaySimulatedHistoryAndCancel() throws {
    try XCTSkipIf(BuziosFlowUITests.travelerEmail.isEmpty, "sin cuenta de test01")
    signIn(BuziosFlowUITests.travelerEmail, BuziosFlowUITests.travelerPassword)
    goTab("Explorar ofertas", until: field("Buscar por nombre o lugar"))
    type("Buscar por nombre o lugar", "escuna")
    waitFor(elementStarting("Passeio de escuna Mar Azul"), 20).tap()
    tap("Reservar en el portal")
    seeStarting("Cotizar y reservar · Passeio de escuna Mar Azul")
    tap("Crear cotización")
    seeStarting("Cotización congelada", 20)
    see("Total BRL")
    shot("cotizacion")
    tap("Pix · simulado")
    tap("Reservar con pago simulado")
    let confirmed = waitFor(elementStarting("Reserva: Confirmada"), 30, "reserva confirmada")
    BuziosFlowUITests.reservationId = (confirmed.label.components(separatedBy: "· ").last ?? "").trimmingCharacters(in: .whitespaces)
    XCTAssertEqual(BuziosFlowUITests.reservationId.count, 36, "id de reserva en la confirmación")
    shot("reserva-confirmada")
    seeStarting("Comprobante: BZ-")
    seeStarting("Confirmada · R$")
    shot("historial")

    // Con una reserva confirmada por delante, la cuenta no se puede eliminar (202612040001). Desde la migración 29
    // un pago simulado ya no cuenta como reembolso pendiente: ese bloqueo lo cubren el e2e y el harness de SQL.
    deleteAccount()
    seeStarting("Tienes reservas en curso o pendientes de pago", 20)
    shot("eliminar-rechazado-reserva-activa")

    tap("Cancelar \(BuziosFlowUITests.reservationId)")
    shot("cancelar-motivo")
    seeStarting("Cancelada", 30)
    shot("cancelada")
  }

  func deleteAccount() {
    tap("Eliminar mi cuenta")
    type("Escribe ELIMINAR para confirmar", "ELIMINAR")
    tap("Eliminar definitivamente")
  }

  func test05ProviderSeesOffersAndBookings() {
    signIn(env["UI_PROVIDER_EMAIL"] ?? "", env["UI_PROVIDER_PASSWORD"] ?? "")
    see("Sesión autenticada · proveedor")
    tap("Mis ofertas")
    seeStarting("Pousada Mar Azul suíte")
    seeStarting("Passeio de escuna Mar Azul")
    shot("proveedor-ofertas")
    tap("Reservas")
    see("Reservas recibidas")
    shot("proveedor-reservas")
    tap("Mi negocio")
    shot("proveedor-negocio")
    signOut()
  }

  func test06AdminConsoleAndRefund() throws {
    signIn(env["UI_ADMIN_EMAIL"] ?? "", env["UI_ADMIN_PASSWORD"] ?? "")
    see("Sesión autenticada · administración")
    for section in ["Proveedores", "Catálogo", "Promociones y contenido", "Finanzas y comisiones", "Configuración"] {
      tap(section)
      shot("admin-\(section)")
    }
    tap("Reservas")
    let id = BuziosFlowUITests.reservationId
    try XCTSkipIf(id.isEmpty, "sin reserva de test04")
    tap("Reembolsar \(id)")
    see("Registrar reembolso simulado")
    shot("admin-reembolso-formulario")
    // El importe viene con el máximo reembolsable; el motivo es obligatorio y lo verán turista y proveedor.
    type("Motivo", "Cancelacion de prueba UI")
    tap("Registrar reembolso")
    see("Reembolso registrado.", 30)
    shot("admin-reembolso-registrado")
  }

  func test07TravelerDeletesAccount() throws {
    try XCTSkipIf(BuziosFlowUITests.travelerEmail.isEmpty, "sin cuenta de test01")
    signIn(BuziosFlowUITests.travelerEmail, BuziosFlowUITests.travelerPassword)
    deleteAccount()
    see("Tu cuenta fue eliminada y se cerró la sesión.", 30)
    shot("cuenta-eliminada")
    type("Correo", BuziosFlowUITests.travelerEmail)
    type("Contraseña", BuziosFlowUITests.travelerPassword)
    tap("Iniciar sesión")
    see("Correo o contraseña incorrectos.", 20)
  }
}

/// Recorrido visual de la variante «Búzios Flow DEMO» (com.buziosflow.demo, instalada aparte con
/// scripts/demo/build-ios.sh sim). Solo navega y guarda capturas en la carpeta indicada por
/// TEST_RUNNER_DEMO_SHOTS; no comprueba datos (eso lo hacen las pruebas Jest de src/demo).
final class DemoTourUITests: XCTestCase {
  func testDemoTour() throws {
    let env = ProcessInfo.processInfo.environment
    let dir = try XCTUnwrap(env["DEMO_SHOTS"], "falta TEST_RUNNER_DEMO_SHOTS")
    let app = XCUIApplication(bundleIdentifier: "com.buziosflow.demo")
    app.terminate()
    app.launch()
    var index = 1
    func shot(_ name: String) {
      sleep(2)
      let path = "\(dir)/\(String(format: "%02d", index))-\(name).png"
      try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: path))
      index += 1
    }
    func tab(_ id: String) {
      let button = app.descendants(matching: .any)["demo-tab-\(id)"]
      XCTAssertTrue(button.waitForExistence(timeout: 15), "pestaña \(id)")
      button.tap()
    }
    XCTAssertTrue(app.descendants(matching: .any)["demo-banner"].waitForExistence(timeout: 30))
    shot("inicio")
    app.swipeUp()
    shot("inicio-2")
    app.swipeUp()
    shot("inicio-3")
    tab("explore"); shot("explorar")
    tab("stories"); shot("stories")
    app.swipeUp(); shot("stories-2")
    tab("orders"); shot("pedidos")
    tab("business"); shot("negocio")
    app.swipeUp(); shot("negocio-2")
    tab("home")
    app.descendants(matching: .any)["demo-language-es"].tap()
    shot("inicio-es")
  }
}
