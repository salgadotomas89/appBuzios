> **BORRADOR — requiere revisión de un abogado brasileño antes de publicarse.**
> Texto preparado a partir do comportamento real do código em 04-12-2026 (branch `work/rc-1.0`). Não afirma
> conformidade legal. Os campos entre colchetes devem ser preenchidos por quem está indicado em
> [expediente-pendientes-juridicos.md](expediente-pendientes-juridicos.md).

# Política de Privacidade — Búzios Flow

Última atualização: [DATA DE PUBLICAÇÃO]

Esta política explica como o aplicativo **Búzios Flow** ("app") trata dados pessoais, nos termos da Lei nº
13.709/2018 (Lei Geral de Proteção de Dados — LGPD).

## 1. Controlador

[RAZÃO SOCIAL], inscrita no CNPJ sob o nº [CNPJ], com sede em [ENDEREÇO] ("nós"). Contato:
[E-MAIL DE CONTATO].

O Búzios Flow é um marketplace que conecta viajantes a prestadores locais de serviços turísticos em Armação dos
Búzios (RJ). Cada prestador é responsável pelos dados que tratar fora do app para prestar o próprio serviço.
[CONFIRMAR COM O JURÍDICO: papel do prestador (controlador independente ou não) quanto aos dados de reserva.]

## 2. Dados que tratamos

| Categoria | Dados | Quando |
| --- | --- | --- |
| Conta | Nome informado no cadastro, e-mail, senha (gerida pelo provedor de autenticação; o app não a armazena), identificador interno da conta, papel (viajante, prestador, administração), data de criação, país do perfil | Ao criar a conta |
| Verificação e acesso | Código de verificação enviado por e-mail; token de sessão guardado de forma cifrada no próprio aparelho (Keychain no iOS, Keystore no Android) | Ao verificar o e-mail e iniciar sessão |
| Reservas | Oferta, datas do serviço, quantidade, valores em BRL (subtotal, taxa de serviço, descontos), situação da reserva, meio de pagamento escolhido (cartão ou Pix), código do comprovante (BZ-XXXX-XXXX), data e hora do check-in | Ao cotar, reservar, pagar, cancelar ou fazer check-in |
| Pagamentos | Nesta versão **não há cobrança real nem coleta de dados de cartão**: o pagamento é simulado. Quando houver um meio de pagamento real, esta política será atualizada antes. | — |
| Ocorrências | Categoria e descrição livre de uma ocorrência que você reportar, e a resposta da administração | Ao reportar uma ocorrência |
| Solicitação de prestador | Nome do estabelecimento, categoria, nome, telefone e e-mail de contato, localização e descrição; resultado da análise | Ao pedir cadastro como prestador |
| Conteúdo do prestador | Ofertas (título, descrição, localização, ponto de encontro, horário, preços, disponibilidade, promoções), perfil comercial (descrição, bairro, idiomas), publicações com link para Instagram ou TikTok e, quando a função estiver ativa, fotos das ofertas (os metadados de localização GPS são removidos antes de guardar) | Ao publicar no portal do prestador |
| Registros de segurança e auditoria | Ações administrativas e de moderação com autor e data; tentativas de validação de comprovante (conta, êxito, data); eventos de reserva | Automaticamente |
| Dados só no aparelho | Favoritos (lista de ofertas), idioma escolhido; o idioma do aparelho é lido apenas para escolher o idioma inicial | Não saem do aparelho |
| Registros técnicos do servidor | Endereço IP e dados técnicos de requisições, conforme a operação do provedor de hospedagem | [CONFIRMAR COM INSFORGE: quais registros guarda e por quanto tempo] |

**O que o app não faz:** não usa sua localização, não acessa contatos, não usa SDKs de publicidade, analytics ou
rastreamento, e não pede documentos de identidade. A câmera e a galeria só são usadas pelo prestador, quando ele
escolhe fotografar ou selecionar fotos das próprias ofertas.

## 3. Finalidades e bases legais (art. 7º da LGPD)

| Finalidade | Base legal |
| --- | --- |
| Criar e manter a conta, verificar o e-mail, manter a sessão | Execução de contrato (art. 7º, V) |
| Cotar, reservar, emitir comprovante, permitir check-in pelo prestador, cancelar | Execução de contrato (art. 7º, V) |
| Analisar pedidos de cadastro de prestador | Procedimentos preliminares a contrato (art. 7º, V) |
| Publicar ofertas, perfis e publicações de prestadores aprovados | Execução de contrato (art. 7º, V) |
| Moderar conteúdo, auditar ações administrativas, limitar tentativas abusivas, prevenir fraude e duplicidade de cobrança | Legítimo interesse (art. 7º, IX), com avaliação [A ELABORAR PELO JURÍDICO] |
| Responder ocorrências e defender direitos | Exercício regular de direitos (art. 7º, VI) |
| Guardar registros de reservas e pagamentos exigidos por lei | Cumprimento de obrigação legal ou regulatória (art. 7º, II) [CONFIRMAR NORMAS APLICÁVEIS] |

Não usamos dados pessoais para publicidade nem para decisões automatizadas que afetem seus interesses.

## 4. Quem vê seus dados

- **Você** vê seus dados de conta, reservas, comprovantes e ocorrências.
- **Prestador:** vê as reservas das próprias ofertas (datas, quantidades, valores, situação), **sem** seu nome, e-mail
  ou identificador. Ao validar o comprovante que você apresentar, confirma a reserva correspondente.
- **Administração do Búzios Flow:** vê nome, e-mail, país e papel de cada conta, reservas, ocorrências, pedidos de
  prestador e registros de auditoria, para operar e dar suporte.
- **Público (inclusive sem conta):** vê apenas ofertas, fotos, perfis comerciais e publicações aprovados de
  prestadores ativos.

## 5. Compartilhamento com terceiros

- **InsForge** ([RAZÃO SOCIAL DO FORNECEDOR INSFORGE]) — hospedagem do banco de dados, autenticação, armazenamento de
  arquivos e funções, e envio dos e-mails de verificação pelo serviço de e-mail gerido pela plataforma. Atua como
  operador, em nosso nome. [CONFIRMAR SUBOPERADORES: provedor de nuvem e de envio de e-mail.]
- **Apple Maps / Google Maps** — ao tocar em "Como chegar", o app abre o aplicativo ou site de mapas com o endereço
  ou ponto de encontro **da oferta**. Não enviamos sua localização; o serviço de mapas trata o acesso segundo a
  própria política.
- **Instagram / TikTok** — ao tocar em uma publicação, o link público é aberto no app ou site oficial dessas redes,
  que tratam o acesso segundo as próprias políticas. O app não usa credenciais nem coleta dados dessas redes.
- **Compartilhamento iniciado por você** — o comprovante pode ser compartilhado pela folha de compartilhamento do
  sistema, com quem você escolher.
- **Autoridades** — quando exigido por lei ou ordem judicial.

Não vendemos dados pessoais.

## 6. Transferência internacional

Os dados são hospedados pela InsForge na região **us-east (Estados Unidos)**. A transferência se apoia em
[MECANISMO DO ART. 33 DA LGPD A DEFINIR PELO JURÍDICO — por exemplo, cláusulas-padrão contratuais aprovadas pela
ANPD].

## 7. Retenção

- **Conta:** enquanto estiver ativa.
- **Após a exclusão da conta:** os dados pessoais do perfil são anonimizados e o acesso é desativado. Registros de
  reservas, eventos de pagamento e auditoria são mantidos **sem os dados pessoais** pelo prazo de
  [PRAZO A CONFIRMAR PELO JURÍDICO], para cumprir obrigações legais e fiscais.
- **Pedidos de prestador, ocorrências e tentativas de validação de comprovante:** [PRAZO A CONFIRMAR PELO JURÍDICO].
- **Registros técnicos do servidor:** [PRAZO INFORMADO PELA INSFORGE].
- **Dados no aparelho:** até você limpá-los ou desinstalar o app.

## 8. Seus direitos (art. 18 da LGPD)

Você pode pedir: confirmação do tratamento; acesso; correção de dados incompletos, inexatos ou desatualizados;
anonimização, bloqueio ou eliminação de dados desnecessários ou excessivos; portabilidade; eliminação dos dados
tratados com consentimento; informação sobre com quem compartilhamos; informação sobre a possibilidade de não
consentir; revogação do consentimento; e revisão de decisões automatizadas. Também pode peticionar à ANPD.

Pedidos: [E-MAIL DE CONTATO] ou pelo encarregado (item 9). Responderemos em [PRAZO A CONFIRMAR PELO JURÍDICO].

### Exclusão da conta

No app: **Minha conta → Excluir minha conta** (em espanhol: Mi cuenta → Eliminar mi cuenta), com confirmação expressa. Fora do app: [URL DA PÁGINA DE EXCLUSÃO].

- A exclusão é recusada enquanto houver **reservas futuras confirmadas ou aguardando pagamento**: cancele-as antes
  ou fale com o suporte. Se você for prestador, a exclusão também é recusada enquanto seu negócio tiver reservas
  confirmadas ou aguardando pagamento: atenda-as ou cancele-as antes.
- Também é recusada enquanto houver **valores a devolver** (reserva paga e cancelada sem reembolso integral, ou
  cobrança em análise) ou **ocorrências abertas**, suas ou sobre reservas do seu negócio: o suporte precisa
  resolvê-las antes, para poder falar com você.
- Contas de administração precisam perder esse papel antes.
- Ao concluir: seus dados pessoais do perfil são anonimizados; os textos que você escreveu (descrição de ocorrências,
  motivos de cancelamento, contato, localização e descrição da sua solicitação de prestador) são substituídos; uma
  solicitação de prestador pendente é recusada; o acesso é desativado e as sessões são revogadas em todos os
  aparelhos. Se você for prestador, suas ofertas e publicações deixam de aparecer, a descrição pública, o bairro e os
  links de redes sociais são apagados e o negócio fica pausado; o nome comercial é mantido no histórico de
  comissões. As fotos das suas ofertas deixam de aparecer na hora e os arquivos são apagados em [PRAZO A CONFIRMAR
  PELO JURÍDICO]. Ficam guardados, sem dados pessoais, os registros descritos no item 7.
- Favoritos e idioma ficam só no aparelho: desinstalar o app os apaga.

## 9. Encarregado (DPO)

[ENCARREGADO/DPO] — [E-MAIL DE CONTATO DO ENCARREGADO].

## 10. Segurança

Entre outras medidas: conexão cifrada (HTTPS); token de sessão guardado só no aparelho, cifrado e sem backup em
nuvem; regras de acesso por linha no banco de dados (cada pessoa lê apenas o que lhe cabe); identificadores de
viajantes ocultos aos prestadores; fotos enviadas apenas por uma função do servidor que verifica o arquivo e remove
metadados de localização; moderação prévia de fotos e publicações; registro de auditoria das ações
administrativas; backup do app desativado no Android. Nenhuma medida elimina todo risco; em caso de incidente
relevante, comunicaremos a ANPD e os titulares conforme o art. 48 da LGPD.

## 11. Crianças e adolescentes

O app não é destinado a menores de [IDADE MÍNIMA A DEFINIR — sugerida 18 anos, por envolver contratação de
serviços]. Não coletamos intencionalmente dados de crianças. [CONFIRMAR COM O JURÍDICO, inclusive art. 14 da LGPD.]

## 12. Alterações

Avisaremos no app ou por e-mail sobre mudanças relevantes, em especial antes de ativar pagamentos reais, notificações
ou novos terceiros. A versão vigente fica em [URL DA POLÍTICA].
