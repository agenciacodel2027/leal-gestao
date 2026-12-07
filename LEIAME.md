# Leal Gestão — app de controle de aluguéis

App simples (abre pelo link e instala no celular como aplicativo) para quem tem muitos imóveis de aluguel.

## O que faz
- **Início:** quanto recebe no mês, quanto já entrou, quanto está atrasado e a lista do que precisa de atenção hoje.
- **Aluguéis:** "Recebi" com um toque; aviso amigável 5 dias antes, aviso no dia e cobrança educada depois de vencido (mensagem pronta no WhatsApp, com histórico de quando avisou). Recibo para imprimir.
- **Contratos:** alerta 60 dias antes de vencer; "Renovar" calcula o reajuste e manda um link para o inquilino assinar pelo celular, com o dedo.
- **Vistorias:** anota cada item com foto (ex.: rachadura na parede); quando consertar, marca "resolvido" com foto de depois e o custo vai sozinho para o Caixa.
- **Caixa:** entradas e saídas do mês; aluguéis recebidos entram sozinhos; baixa planilha para o Excel.
- **Área do inquilino:** link só dele com o próximo vencimento, PIX, pagamentos, vistoria e pedido de conserto.
- **Ajustes:** nome do negócio, logo, cor, PIX, dias dos avisos e textos das mensagens (a "cara" do cliente).

## Limites desta versão (demonstração)
- Os dados ficam no aparelho (navegador). O inquilino ver **no celular dele em tempo real** e a assinatura chegar no app do dono pede a **nuvem** (banco de dados com login, ex.: Supabase grátis).
- Os avisos saem com **um toque** no WhatsApp. Para saírem **100% sozinhos**, precisa da API oficial do WhatsApp (a mesma ideia do robô secretária).
- A assinatura pelo dedo registra data, hora e aparelho. Para validade jurídica mais forte, ligar um serviço de assinatura eletrônica (gov.br, ZapSign, Autentique, Clicksign).

## No ar
https://agenciacodel2027.github.io/leal-gestao/
Para atualizar depois de mudar algo: `python sites-no-ar/subir_github.py gestao-alugueis leal-gestao` (subir o `?v=` no index.html e no sw.js).
