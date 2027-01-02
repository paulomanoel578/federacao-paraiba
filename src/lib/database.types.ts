
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "auditoria": {
                  Row: {
                    "acao": string,"antes": Json | null,"criado_em": string,"criado_por": string | null,"depois": Json | null,"id": string,"perfil_id": string | null,"registro_id": string | null,"tabela": string
                  }
                  ComputedFields: never
                  Insert: {
                    "acao": string,"antes"?: Json | null,"criado_em"?: string,"criado_por"?: string | null,"depois"?: Json | null,"id"?: string,"perfil_id"?: string | null,"registro_id"?: string | null,"tabela": string
                  }
                  Update: {
                    "acao"?: string,"antes"?: Json | null,"criado_em"?: string,"criado_por"?: string | null,"depois"?: Json | null,"id"?: string,"perfil_id"?: string | null,"registro_id"?: string | null,"tabela"?: string
                  }
                  Relationships: [
                    
                  ]
                },"categorias": {
                  Row: {
                    "ativa": boolean,"criado_em": string,"criado_por": string | null,"id": string,"nome": string,"tipo": Database["public"]['Enums']["tipo_lancamento"],"ump_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "ativa"?: boolean,"criado_em"?: string,"criado_por"?: string | null,"id"?: string,"nome": string,"tipo": Database["public"]['Enums']["tipo_lancamento"],"ump_id"?: string | null
                  }
                  Update: {
                    "ativa"?: boolean,"criado_em"?: string,"criado_por"?: string | null,"id"?: string,"nome"?: string,"tipo"?: Database["public"]['Enums']["tipo_lancamento"],"ump_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "categorias_criado_por_fkey"
      columns: ["criado_por"]
isOneToOne: false
      referencedRelation: "perfis"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "categorias_ump_id_fkey"
      columns: ["ump_id"]
isOneToOne: false
      referencedRelation: "umps"
      referencedColumns: ["id"]
    }
                  ]
                },"cobrancas": {
                  Row: {
                    "competencia": string,"criado_em": string,"criado_por": string | null,"id": string,"isencao_motivo": string | null,"lancamento_id": string | null,"modalidade": Database["public"]['Enums']["modalidade_contribuicao"],"socio_id": string,"status": Database["public"]['Enums']["status_cobranca"],"ump_id": string,"valor_centavos": number
                  }
                  ComputedFields: never
                  Insert: {
                    "competencia": string,"criado_em"?: string,"criado_por"?: string | null,"id"?: string,"isencao_motivo"?: string | null,"lancamento_id"?: string | null,"modalidade": Database["public"]['Enums']["modalidade_contribuicao"],"socio_id": string,"status"?: Database["public"]['Enums']["status_cobranca"],"ump_id": string,"valor_centavos": number
                  }
                  Update: {
                    "competencia"?: string,"criado_em"?: string,"criado_por"?: string | null,"id"?: string,"isencao_motivo"?: string | null,"lancamento_id"?: string | null,"modalidade"?: Database["public"]['Enums']["modalidade_contribuicao"],"socio_id"?: string,"status"?: Database["public"]['Enums']["status_cobranca"],"ump_id"?: string,"valor_centavos"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "cobrancas_criado_por_fkey"
      columns: ["criado_por"]
isOneToOne: false
      referencedRelation: "perfis"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cobrancas_lancamento_id_fkey"
      columns: ["lancamento_id"]
isOneToOne: true
      referencedRelation: "lancamentos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cobrancas_socio_id_fkey"
      columns: ["socio_id"]
isOneToOne: false
      referencedRelation: "socios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cobrancas_ump_id_fkey"
      columns: ["ump_id"]
isOneToOne: false
      referencedRelation: "umps"
      referencedColumns: ["id"]
    }
                  ]
                },"comprovantes": {
                  Row: {
                    "criado_em": string,"criado_por": string | null,"id": string,"lancamento_id": string,"mime": string,"ordem": number,"path": string,"tamanho_bytes": number,"ump_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "criado_em"?: string,"criado_por"?: string | null,"id"?: string,"lancamento_id": string,"mime": string,"ordem": number,"path": string,"tamanho_bytes": number,"ump_id": string
                  }
                  Update: {
                    "criado_em"?: string,"criado_por"?: string | null,"id"?: string,"lancamento_id"?: string,"mime"?: string,"ordem"?: number,"path"?: string,"tamanho_bytes"?: number,"ump_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "comprovantes_criado_por_fkey"
      columns: ["criado_por"]
isOneToOne: false
      referencedRelation: "perfis"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comprovantes_lancamento_id_fkey"
      columns: ["lancamento_id"]
isOneToOne: false
      referencedRelation: "lancamentos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comprovantes_ump_id_fkey"
      columns: ["ump_id"]
isOneToOne: false
      referencedRelation: "umps"
      referencedColumns: ["id"]
    }
                  ]
                },"config_contribuicao": {
                  Row: {
                    "criado_em": string,"criado_por": string | null,"id": string,"inclui_cooperadores": boolean,"modalidade": Database["public"]['Enums']["modalidade_contribuicao"],"ump_id": string,"valor_centavos": number,"vigente_desde": string
                  }
                  ComputedFields: never
                  Insert: {
                    "criado_em"?: string,"criado_por"?: string | null,"id"?: string,"inclui_cooperadores"?: boolean,"modalidade": Database["public"]['Enums']["modalidade_contribuicao"],"ump_id": string,"valor_centavos": number,"vigente_desde": string
                  }
                  Update: {
                    "criado_em"?: string,"criado_por"?: string | null,"id"?: string,"inclui_cooperadores"?: boolean,"modalidade"?: Database["public"]['Enums']["modalidade_contribuicao"],"ump_id"?: string,"valor_centavos"?: number,"vigente_desde"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "config_contribuicao_criado_por_fkey"
      columns: ["criado_por"]
isOneToOne: false
      referencedRelation: "perfis"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "config_contribuicao_ump_id_fkey"
      columns: ["ump_id"]
isOneToOne: false
      referencedRelation: "umps"
      referencedColumns: ["id"]
    }
                  ]
                },"config_site": {
                  Row: {
                    "atualizado_em": string,"atualizado_por": string | null,"email_contato": string | null,"id": string,"instagram": string | null,"sobre": string,"unica": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "atualizado_em"?: string,"atualizado_por"?: string | null,"email_contato"?: string | null,"id"?: string,"instagram"?: string | null,"sobre": string,"unica"?: boolean
                  }
                  Update: {
                    "atualizado_em"?: string,"atualizado_por"?: string | null,"email_contato"?: string | null,"id"?: string,"instagram"?: string | null,"sobre"?: string,"unica"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "config_site_atualizado_por_fkey"
      columns: ["atualizado_por"]
isOneToOne: false
      referencedRelation: "perfis"
      referencedColumns: ["id"]
    }
                  ]
                },"configuracoes": {
                  Row: {
                    "criado_em": string,"criado_por": string | null,"faixa_idade_max": number,"faixa_idade_min": number,"id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "criado_em"?: string,"criado_por"?: string | null,"faixa_idade_max"?: number,"faixa_idade_min"?: number,"id"?: string
                  }
                  Update: {
                    "criado_em"?: string,"criado_por"?: string | null,"faixa_idade_max"?: number,"faixa_idade_min"?: number,"id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "configuracoes_criado_por_fkey"
      columns: ["criado_por"]
isOneToOne: false
      referencedRelation: "perfis"
      referencedColumns: ["id"]
    }
                  ]
                },"diretorias": {
                  Row: {
                    "cargo": string,"consentimento_em": string | null,"consentimento_por": string | null,"criado_em": string,"criado_por": string | null,"foto_path": string | null,"gestao_fim": string | null,"gestao_inicio": string,"id": string,"instagram": string | null,"nome": string,"ordem": number,"publicar": boolean,"ump_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cargo": string,"consentimento_em"?: string | null,"consentimento_por"?: string | null,"criado_em"?: string,"criado_por"?: string | null,"foto_path"?: string | null,"gestao_fim"?: string | null,"gestao_inicio": string,"id"?: string,"instagram"?: string | null,"nome": string,"ordem"?: number,"publicar"?: boolean,"ump_id"?: string | null
                  }
                  Update: {
                    "cargo"?: string,"consentimento_em"?: string | null,"consentimento_por"?: string | null,"criado_em"?: string,"criado_por"?: string | null,"foto_path"?: string | null,"gestao_fim"?: string | null,"gestao_inicio"?: string,"id"?: string,"instagram"?: string | null,"nome"?: string,"ordem"?: number,"publicar"?: boolean,"ump_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "diretorias_consentimento_por_fkey"
      columns: ["consentimento_por"]
isOneToOne: false
      referencedRelation: "perfis"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "diretorias_criado_por_fkey"
      columns: ["criado_por"]
isOneToOne: false
      referencedRelation: "perfis"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "diretorias_ump_id_fkey"
      columns: ["ump_id"]
isOneToOne: false
      referencedRelation: "umps"
      referencedColumns: ["id"]
    }
                  ]
                },"documentos": {
                  Row: {
                    "categoria": string,"criado_em": string,"criado_por": string | null,"data_versao": string | null,"descricao": string | null,"gtsi": boolean,"id": string,"mime": string | null,"path": string | null,"publico": boolean,"tamanho_bytes": number | null,"tipo": Database["public"]['Enums']["tipo_documento"],"titulo": string,"url": string | null,"versao": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "categoria": string,"criado_em"?: string,"criado_por"?: string | null,"data_versao"?: string | null,"descricao"?: string | null,"gtsi"?: boolean,"id"?: string,"mime"?: string | null,"path"?: string | null,"publico"?: boolean,"tamanho_bytes"?: number | null,"tipo": Database["public"]['Enums']["tipo_documento"],"titulo": string,"url"?: string | null,"versao"?: string | null
                  }
                  Update: {
                    "categoria"?: string,"criado_em"?: string,"criado_por"?: string | null,"data_versao"?: string | null,"descricao"?: string | null,"gtsi"?: boolean,"id"?: string,"mime"?: string | null,"path"?: string | null,"publico"?: boolean,"tamanho_bytes"?: number | null,"tipo"?: Database["public"]['Enums']["tipo_documento"],"titulo"?: string,"url"?: string | null,"versao"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "documentos_criado_por_fkey"
      columns: ["criado_por"]
isOneToOne: false
      referencedRelation: "perfis"
      referencedColumns: ["id"]
    }
                  ]
                },"email_outbox": {
                  Row: {
                    "chave": string,"criado_em": string,"dados": NonNullable<Json>,"destinatario": string,"enviado_em": string | null,"id": string,"modelo": Database["public"]['Enums']["modelo_email"],"proxima_tentativa": string,"reservado_em": string | null,"status": Database["public"]['Enums']["status_email"],"tentativas": number,"ultimo_erro": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "chave": string,"criado_em"?: string,"dados"?: NonNullable<Json>,"destinatario": string,"enviado_em"?: string | null,"id"?: string,"modelo": Database["public"]['Enums']["modelo_email"],"proxima_tentativa"?: string,"reservado_em"?: string | null,"status"?: Database["public"]['Enums']["status_email"],"tentativas"?: number,"ultimo_erro"?: string | null
                  }
                  Update: {
                    "chave"?: string,"criado_em"?: string,"dados"?: NonNullable<Json>,"destinatario"?: string,"enviado_em"?: string | null,"id"?: string,"modelo"?: Database["public"]['Enums']["modelo_email"],"proxima_tentativa"?: string,"reservado_em"?: string | null,"status"?: Database["public"]['Enums']["status_email"],"tentativas"?: number,"ultimo_erro"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"envios": {
                  Row: {
                    "ano": number | null,"criado_em": string,"criado_por": string | null,"id": string,"mime": string,"observacao": string | null,"path": string,"reenvio_de": string | null,"respondido_em": string | null,"respondido_por": string | null,"status": Database["public"]['Enums']["status_envio"],"tamanho_bytes": number,"tipo": Database["public"]['Enums']["tipo_envio"],"titulo": string,"ump_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ano"?: number | null,"criado_em"?: string,"criado_por"?: string | null,"id"?: string,"mime": string,"observacao"?: string | null,"path": string,"reenvio_de"?: string | null,"respondido_em"?: string | null,"respondido_por"?: string | null,"status"?: Database["public"]['Enums']["status_envio"],"tamanho_bytes": number,"tipo": Database["public"]['Enums']["tipo_envio"],"titulo": string,"ump_id": string
                  }
                  Update: {
                    "ano"?: number | null,"criado_em"?: string,"criado_por"?: string | null,"id"?: string,"mime"?: string,"observacao"?: string | null,"path"?: string,"reenvio_de"?: string | null,"respondido_em"?: string | null,"respondido_por"?: string | null,"status"?: Database["public"]['Enums']["status_envio"],"tamanho_bytes"?: number,"tipo"?: Database["public"]['Enums']["tipo_envio"],"titulo"?: string,"ump_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "envios_criado_por_fkey"
      columns: ["criado_por"]
isOneToOne: false
      referencedRelation: "perfis"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "envios_reenvio_de_fkey"
      columns: ["reenvio_de"]
isOneToOne: false
      referencedRelation: "envios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "envios_respondido_por_fkey"
      columns: ["respondido_por"]
isOneToOne: false
      referencedRelation: "perfis"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "envios_ump_id_fkey"
      columns: ["ump_id"]
isOneToOne: false
      referencedRelation: "umps"
      referencedColumns: ["id"]
    }
                  ]
                },"exercicios": {
                  Row: {
                    "ano": number,"criado_em": string,"criado_por": string | null,"fechado_em": string | null,"fechado_por": string | null,"id": string,"reaberto_em": string | null,"reaberto_motivo": string | null,"saldo_inicial_centavos": number,"ultimo_numero": number,"ump_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ano": number,"criado_em"?: string,"criado_por"?: string | null,"fechado_em"?: string | null,"fechado_por"?: string | null,"id"?: string,"reaberto_em"?: string | null,"reaberto_motivo"?: string | null,"saldo_inicial_centavos"?: number,"ultimo_numero"?: number,"ump_id": string
                  }
                  Update: {
                    "ano"?: number,"criado_em"?: string,"criado_por"?: string | null,"fechado_em"?: string | null,"fechado_por"?: string | null,"id"?: string,"reaberto_em"?: string | null,"reaberto_motivo"?: string | null,"saldo_inicial_centavos"?: number,"ultimo_numero"?: number,"ump_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "exercicios_criado_por_fkey"
      columns: ["criado_por"]
isOneToOne: false
      referencedRelation: "perfis"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "exercicios_fechado_por_fkey"
      columns: ["fechado_por"]
isOneToOne: false
      referencedRelation: "perfis"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "exercicios_ump_id_fkey"
      columns: ["ump_id"]
isOneToOne: false
      referencedRelation: "umps"
      referencedColumns: ["id"]
    }
                  ]
                },"lancamentos": {
                  Row: {
                    "ano": number,"categoria_id": string,"cobranca_id": string | null,"codigo": string,"criado_em": string,"criado_por": string | null,"data": string,"descricao": string,"estorno_de": string | null,"forma_pagamento": Database["public"]['Enums']["forma_pagamento"],"id": string,"numero": number,"socio_id": string | null,"tipo": Database["public"]['Enums']["tipo_lancamento"],"ump_id": string,"valor_centavos": number
                  }
                  ComputedFields: never
                  Insert: {
                    "ano": number,"categoria_id": string,"cobranca_id"?: string | null,"codigo": string,"criado_em"?: string,"criado_por"?: string | null,"data": string,"descricao": string,"estorno_de"?: string | null,"forma_pagamento": Database["public"]['Enums']["forma_pagamento"],"id"?: string,"numero": number,"socio_id"?: string | null,"tipo": Database["public"]['Enums']["tipo_lancamento"],"ump_id": string,"valor_centavos": number
                  }
                  Update: {
                    "ano"?: number,"categoria_id"?: string,"cobranca_id"?: string | null,"codigo"?: string,"criado_em"?: string,"criado_por"?: string | null,"data"?: string,"descricao"?: string,"estorno_de"?: string | null,"forma_pagamento"?: Database["public"]['Enums']["forma_pagamento"],"id"?: string,"numero"?: number,"socio_id"?: string | null,"tipo"?: Database["public"]['Enums']["tipo_lancamento"],"ump_id"?: string,"valor_centavos"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "lancamentos_categoria_id_fkey"
      columns: ["categoria_id"]
isOneToOne: false
      referencedRelation: "categorias"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lancamentos_cobranca_fk"
      columns: ["cobranca_id"]
isOneToOne: false
      referencedRelation: "cobrancas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lancamentos_criado_por_fkey"
      columns: ["criado_por"]
isOneToOne: false
      referencedRelation: "perfis"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lancamentos_estorno_de_fkey"
      columns: ["estorno_de"]
isOneToOne: true
      referencedRelation: "lancamentos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lancamentos_socio_id_fkey"
      columns: ["socio_id"]
isOneToOne: false
      referencedRelation: "socios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lancamentos_ump_id_ano_fkey"
      columns: ["ump_id","ano"]
isOneToOne: false
      referencedRelation: "exercicios"
      referencedColumns: ["ump_id","ano"]
    }
                  ]
                },"per_capita": {
                  Row: {
                    "ano": number,"congelado_em": string | null,"congelado_por": string | null,"conta_cooperadores": boolean,"criado_em": string,"criado_por": string | null,"data_corte": string,"id": string,"prazo": string,"valor_centavos": number
                  }
                  ComputedFields: never
                  Insert: {
                    "ano": number,"congelado_em"?: string | null,"congelado_por"?: string | null,"conta_cooperadores"?: boolean,"criado_em"?: string,"criado_por"?: string | null,"data_corte": string,"id"?: string,"prazo": string,"valor_centavos": number
                  }
                  Update: {
                    "ano"?: number,"congelado_em"?: string | null,"congelado_por"?: string | null,"conta_cooperadores"?: boolean,"criado_em"?: string,"criado_por"?: string | null,"data_corte"?: string,"id"?: string,"prazo"?: string,"valor_centavos"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "per_capita_congelado_por_fkey"
      columns: ["congelado_por"]
isOneToOne: false
      referencedRelation: "perfis"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "per_capita_criado_por_fkey"
      columns: ["criado_por"]
isOneToOne: false
      referencedRelation: "perfis"
      referencedColumns: ["id"]
    }
                  ]
                },"perfis": {
                  Row: {
                    "criado_em": string,"criado_por": string | null,"email": string,"id": string,"nome": string,"status": Database["public"]['Enums']["status_perfil"],"termo_aceito_em": string | null,"termo_versao": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "criado_em"?: string,"criado_por"?: string | null,"email": string,"id": string,"nome"?: string,"status"?: Database["public"]['Enums']["status_perfil"],"termo_aceito_em"?: string | null,"termo_versao"?: string | null
                  }
                  Update: {
                    "criado_em"?: string,"criado_por"?: string | null,"email"?: string,"id"?: string,"nome"?: string,"status"?: Database["public"]['Enums']["status_perfil"],"termo_aceito_em"?: string | null,"termo_versao"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"programacoes": {
                  Row: {
                    "cancelada": boolean,"criado_em": string,"criado_por": string | null,"descricao": string | null,"fim": string | null,"id": string,"imagem_path": string | null,"inicio": string,"local": string | null,"responsavel": string | null,"titulo": string,"ump_id": string | null,"visibilidade": Database["public"]['Enums']["visibilidade_programacao"]
                  }
                  ComputedFields: never
                  Insert: {
                    "cancelada"?: boolean,"criado_em"?: string,"criado_por"?: string | null,"descricao"?: string | null,"fim"?: string | null,"id"?: string,"imagem_path"?: string | null,"inicio": string,"local"?: string | null,"responsavel"?: string | null,"titulo": string,"ump_id"?: string | null,"visibilidade"?: Database["public"]['Enums']["visibilidade_programacao"]
                  }
                  Update: {
                    "cancelada"?: boolean,"criado_em"?: string,"criado_por"?: string | null,"descricao"?: string | null,"fim"?: string | null,"id"?: string,"imagem_path"?: string | null,"inicio"?: string,"local"?: string | null,"responsavel"?: string | null,"titulo"?: string,"ump_id"?: string | null,"visibilidade"?: Database["public"]['Enums']["visibilidade_programacao"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "programacoes_criado_por_fkey"
      columns: ["criado_por"]
isOneToOne: false
      referencedRelation: "perfis"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "programacoes_ump_id_fkey"
      columns: ["ump_id"]
isOneToOne: false
      referencedRelation: "umps"
      referencedColumns: ["id"]
    }
                  ]
                },"repasses": {
                  Row: {
                    "ano": number,"confirmado_em": string | null,"confirmado_por": string | null,"criado_em": string,"criado_por": string | null,"id": string,"lancamento_id": string | null,"qtd_ativos": number,"registrado_em": string | null,"status": Database["public"]['Enums']["status_repasse"],"ump_id": string,"valor_devido_centavos": number
                  }
                  ComputedFields: never
                  Insert: {
                    "ano": number,"confirmado_em"?: string | null,"confirmado_por"?: string | null,"criado_em"?: string,"criado_por"?: string | null,"id"?: string,"lancamento_id"?: string | null,"qtd_ativos": number,"registrado_em"?: string | null,"status"?: Database["public"]['Enums']["status_repasse"],"ump_id": string,"valor_devido_centavos": number
                  }
                  Update: {
                    "ano"?: number,"confirmado_em"?: string | null,"confirmado_por"?: string | null,"criado_em"?: string,"criado_por"?: string | null,"id"?: string,"lancamento_id"?: string | null,"qtd_ativos"?: number,"registrado_em"?: string | null,"status"?: Database["public"]['Enums']["status_repasse"],"ump_id"?: string,"valor_devido_centavos"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "repasses_ano_fkey"
      columns: ["ano"]
isOneToOne: false
      referencedRelation: "per_capita"
      referencedColumns: ["ano"]
    },{
      foreignKeyName: "repasses_confirmado_por_fkey"
      columns: ["confirmado_por"]
isOneToOne: false
      referencedRelation: "perfis"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "repasses_criado_por_fkey"
      columns: ["criado_por"]
isOneToOne: false
      referencedRelation: "perfis"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "repasses_lancamento_id_fkey"
      columns: ["lancamento_id"]
isOneToOne: true
      referencedRelation: "lancamentos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "repasses_ump_id_fkey"
      columns: ["ump_id"]
isOneToOne: false
      referencedRelation: "umps"
      referencedColumns: ["id"]
    }
                  ]
                },"socios": {
                  Row: {
                    "admitido_em": string,"categoria": Database["public"]['Enums']["categoria_socio"],"criado_em": string,"criado_por": string | null,"data_nascimento": string,"desligado_em": string | null,"email": string | null,"id": string,"nome": string,"perfil_id": string | null,"situacao": Database["public"]['Enums']["situacao_socio"],"telefone": string | null,"ump_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "admitido_em": string,"categoria"?: Database["public"]['Enums']["categoria_socio"],"criado_em"?: string,"criado_por"?: string | null,"data_nascimento": string,"desligado_em"?: string | null,"email"?: string | null,"id"?: string,"nome": string,"perfil_id"?: string | null,"situacao"?: Database["public"]['Enums']["situacao_socio"],"telefone"?: string | null,"ump_id": string
                  }
                  Update: {
                    "admitido_em"?: string,"categoria"?: Database["public"]['Enums']["categoria_socio"],"criado_em"?: string,"criado_por"?: string | null,"data_nascimento"?: string,"desligado_em"?: string | null,"email"?: string | null,"id"?: string,"nome"?: string,"perfil_id"?: string | null,"situacao"?: Database["public"]['Enums']["situacao_socio"],"telefone"?: string | null,"ump_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "socios_criado_por_fkey"
      columns: ["criado_por"]
isOneToOne: false
      referencedRelation: "perfis"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "socios_perfil_id_fkey"
      columns: ["perfil_id"]
isOneToOne: false
      referencedRelation: "perfis"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "socios_ump_id_fkey"
      columns: ["ump_id"]
isOneToOne: false
      referencedRelation: "umps"
      referencedColumns: ["id"]
    }
                  ]
                },"umps": {
                  Row: {
                    "cidade": string,"codigo_ibge": string,"criado_em": string,"criado_por": string | null,"data_organizacao": string | null,"id": string,"igreja": string,"logo_path": string | null,"nome": string,"redes_sociais": NonNullable<Json>,"status": Database["public"]['Enums']["status_ump"]
                  }
                  ComputedFields: never
                  Insert: {
                    "cidade": string,"codigo_ibge": string,"criado_em"?: string,"criado_por"?: string | null,"data_organizacao"?: string | null,"id"?: string,"igreja"?: string,"logo_path"?: string | null,"nome": string,"redes_sociais"?: NonNullable<Json>,"status"?: Database["public"]['Enums']["status_ump"]
                  }
                  Update: {
                    "cidade"?: string,"codigo_ibge"?: string,"criado_em"?: string,"criado_por"?: string | null,"data_organizacao"?: string | null,"id"?: string,"igreja"?: string,"logo_path"?: string | null,"nome"?: string,"redes_sociais"?: NonNullable<Json>,"status"?: Database["public"]['Enums']["status_ump"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "umps_criado_por_fkey"
      columns: ["criado_por"]
isOneToOne: false
      referencedRelation: "perfis"
      referencedColumns: ["id"]
    }
                  ]
                },"vinculos": {
                  Row: {
                    "criado_em": string,"criado_por": string | null,"encerrado_em": string | null,"fim": string | null,"id": string,"inicio": string,"papel": Database["public"]['Enums']["papel"],"perfil_id": string,"ump_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "criado_em"?: string,"criado_por"?: string | null,"encerrado_em"?: string | null,"fim"?: string | null,"id"?: string,"inicio": string,"papel": Database["public"]['Enums']["papel"],"perfil_id": string,"ump_id"?: string | null
                  }
                  Update: {
                    "criado_em"?: string,"criado_por"?: string | null,"encerrado_em"?: string | null,"fim"?: string | null,"id"?: string,"inicio"?: string,"papel"?: Database["public"]['Enums']["papel"],"perfil_id"?: string,"ump_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "vinculos_criado_por_fkey"
      columns: ["criado_por"]
isOneToOne: false
      referencedRelation: "perfis"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "vinculos_perfil_id_fkey"
      columns: ["perfil_id"]
isOneToOne: false
      referencedRelation: "perfis"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "vinculos_ump_id_fkey"
      columns: ["ump_id"]
isOneToOne: false
      referencedRelation: "umps"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "abrir_exercicio":
{ Args: { "p_ano": number,"p_saldo_inicial_centavos"?: number,"p_ump": string }; Returns: {
              "ano": number,
"criado_em": string,
"criado_por": string | null,
"fechado_em": string | null,
"fechado_por": string | null,
"id": string,
"reaberto_em": string | null,
"reaberto_motivo": string | null,
"saldo_inicial_centavos": number,
"ultimo_numero": number,
"ump_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "exercicios"
        isOneToOne: true
        isSetofReturn: false
      } },
"aceitar_termo":
{ Args: { "p_versao": string }; Returns: undefined
                           },
"alocar_usuario":
{ Args: { "p_fim"?: string,"p_inicio"?: string,"p_papel": Database["public"]['Enums']["papel"],"p_perfil": string,"p_tambem_socio"?: boolean,"p_ump"?: string }; Returns: string
                           },
"baixar_cobranca":
{ Args: { "p_cobranca_id": string,"p_data": string,"p_forma_pagamento": Database["public"]['Enums']["forma_pagamento"] }; Returns: {
              "ano": number,
"categoria_id": string,
"cobranca_id": string | null,
"codigo": string,
"criado_em": string,
"criado_por": string | null,
"data": string,
"descricao": string,
"estorno_de": string | null,
"forma_pagamento": Database["public"]['Enums']["forma_pagamento"],
"id": string,
"numero": number,
"socio_id": string | null,
"tipo": Database["public"]['Enums']["tipo_lancamento"],
"ump_id": string,
"valor_centavos": number
            }
                          SetofOptions: {
        from: "*"
        to: "lancamentos"
        isOneToOne: true
        isSetofReturn: false
      } },
"cancelar_isencao":
{ Args: { "p_cobranca_id": string }; Returns: {
              "competencia": string,
"criado_em": string,
"criado_por": string | null,
"id": string,
"isencao_motivo": string | null,
"lancamento_id": string | null,
"modalidade": Database["public"]['Enums']["modalidade_contribuicao"],
"socio_id": string,
"status": Database["public"]['Enums']["status_cobranca"],
"ump_id": string,
"valor_centavos": number
            }
                          SetofOptions: {
        from: "*"
        to: "cobrancas"
        isOneToOne: true
        isSetofReturn: false
      } },
"concluir_email":
{ Args: { "p_erro"?: string,"p_id": string,"p_resultado": string }; Returns: undefined
                           },
"confirmar_repasse":
{ Args: { "p_repasse_id": string }; Returns: {
              "ano": number,
"confirmado_em": string | null,
"confirmado_por": string | null,
"criado_em": string,
"criado_por": string | null,
"id": string,
"lancamento_id": string | null,
"qtd_ativos": number,
"registrado_em": string | null,
"status": Database["public"]['Enums']["status_repasse"],
"ump_id": string,
"valor_devido_centavos": number
            }
                          SetofOptions: {
        from: "*"
        to: "repasses"
        isOneToOne: true
        isSetofReturn: false
      } },
"congelar_per_capita":
{ Args: { "p_ano": number }; Returns: number
                           },
"contas_de_socio":
{ Args: { "p_ump": string }; Returns: {
              "email": string,"nome": string,"perfil_id": string,"socio_id": string
            }[]
                           },
"ddl_politicas_storage":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"definir_admin_inicial":
{ Args: { "p_email": string }; Returns: string
                           },
"definir_contribuicao":
{ Args: { "p_inclui_cooperadores"?: boolean,"p_modalidade": Database["public"]['Enums']["modalidade_contribuicao"],"p_ump": string,"p_valor_centavos": number,"p_vigente_desde"?: string }; Returns: {
              "criado_em": string,
"criado_por": string | null,
"id": string,
"inclui_cooperadores": boolean,
"modalidade": Database["public"]['Enums']["modalidade_contribuicao"],
"ump_id": string,
"valor_centavos": number,
"vigente_desde": string
            }
                          SetofOptions: {
        from: "*"
        to: "config_contribuicao"
        isOneToOne: true
        isSetofReturn: false
      } },
"definir_per_capita":
{ Args: { "p_ano": number,"p_conta_cooperadores"?: boolean,"p_data_corte": string,"p_prazo": string,"p_valor_centavos": number }; Returns: {
              "ano": number,
"congelado_em": string | null,
"congelado_por": string | null,
"conta_cooperadores": boolean,
"criado_em": string,
"criado_por": string | null,
"data_corte": string,
"id": string,
"prazo": string,
"valor_centavos": number
            }
                          SetofOptions: {
        from: "*"
        to: "per_capita"
        isOneToOne: true
        isSetofReturn: false
      } },
"definir_saldo_inicial":
{ Args: { "p_ano": number,"p_saldo_inicial_centavos": number,"p_ump": string }; Returns: {
              "ano": number,
"criado_em": string,
"criado_por": string | null,
"fechado_em": string | null,
"fechado_por": string | null,
"id": string,
"reaberto_em": string | null,
"reaberto_motivo": string | null,
"saldo_inicial_centavos": number,
"ultimo_numero": number,
"ump_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "exercicios"
        isOneToOne: true
        isSetofReturn: false
      } },
"editar_vinculo":
{ Args: { "p_fim"?: string,"p_inicio": string,"p_papel": Database["public"]['Enums']["papel"],"p_ump"?: string,"p_vinculo": string }; Returns: undefined
                           },
"encerrar_vinculo":
{ Args: { "p_vinculo": string }; Returns: undefined
                           },
"estornar_lancamento":
{ Args: { "p_lancamento_id": string,"p_motivo": string }; Returns: {
              "ano": number,
"categoria_id": string,
"cobranca_id": string | null,
"codigo": string,
"criado_em": string,
"criado_por": string | null,
"data": string,
"descricao": string,
"estorno_de": string | null,
"forma_pagamento": Database["public"]['Enums']["forma_pagamento"],
"id": string,
"numero": number,
"socio_id": string | null,
"tipo": Database["public"]['Enums']["tipo_lancamento"],
"ump_id": string,
"valor_centavos": number
            }
                          SetofOptions: {
        from: "*"
        to: "lancamentos"
        isOneToOne: true
        isSetofReturn: false
      } },
"fechar_exercicio":
{ Args: { "p_ano": number,"p_ump": string }; Returns: {
              "ano": number,
"criado_em": string,
"criado_por": string | null,
"fechado_em": string | null,
"fechado_por": string | null,
"id": string,
"reaberto_em": string | null,
"reaberto_motivo": string | null,
"saldo_inicial_centavos": number,
"ultimo_numero": number,
"ump_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "exercicios"
        isOneToOne: true
        isSetofReturn: false
      } },
"gerar_cobrancas":
{ Args: { "p_competencia": string,"p_ump": string }; Returns: number
                           },
"isentar_cobranca":
{ Args: { "p_cobranca_id": string,"p_motivo": string }; Returns: {
              "competencia": string,
"criado_em": string,
"criado_por": string | null,
"id": string,
"isencao_motivo": string | null,
"lancamento_id": string | null,
"modalidade": Database["public"]['Enums']["modalidade_contribuicao"],
"socio_id": string,
"status": Database["public"]['Enums']["status_cobranca"],
"ump_id": string,
"valor_centavos": number
            }
                          SetofOptions: {
        from: "*"
        to: "cobrancas"
        isOneToOne: true
        isSetofReturn: false
      } },
"ligar_socio_conta":
{ Args: { "p_perfil_id": string,"p_socio_id": string }; Returns: undefined
                           },
"reabrir_exercicio":
{ Args: { "p_ano": number,"p_motivo": string,"p_ump": string }; Returns: {
              "ano": number,
"criado_em": string,
"criado_por": string | null,
"fechado_em": string | null,
"fechado_por": string | null,
"id": string,
"reaberto_em": string | null,
"reaberto_motivo": string | null,
"saldo_inicial_centavos": number,
"ultimo_numero": number,
"ump_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "exercicios"
        isOneToOne: true
        isSetofReturn: false
      } },
"recusar_usuario":
{ Args: { "p_perfil": string }; Returns: undefined
                           },
"reenviar_email":
{ Args: { "p_id": string }; Returns: undefined
                           },
"registrar_comprovante":
{ Args: { "p_lancamento_id": string,"p_path": string }; Returns: {
              "criado_em": string,
"criado_por": string | null,
"id": string,
"lancamento_id": string,
"mime": string,
"ordem": number,
"path": string,
"tamanho_bytes": number,
"ump_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "comprovantes"
        isOneToOne: true
        isSetofReturn: false
      } },
"registrar_envio":
{ Args: { "p_ano": number,"p_envio_id": string,"p_path": string,"p_reenvio_de"?: string,"p_tipo": Database["public"]['Enums']["tipo_envio"],"p_titulo": string,"p_ump": string }; Returns: {
              "ano": number | null,
"criado_em": string,
"criado_por": string | null,
"id": string,
"mime": string,
"observacao": string | null,
"path": string,
"reenvio_de": string | null,
"respondido_em": string | null,
"respondido_por": string | null,
"status": Database["public"]['Enums']["status_envio"],
"tamanho_bytes": number,
"tipo": Database["public"]['Enums']["tipo_envio"],
"titulo": string,
"ump_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "envios"
        isOneToOne: true
        isSetofReturn: false
      } },
"registrar_lancamento":
{ Args: { "p_categoria_id": string,"p_data": string,"p_descricao": string,"p_forma_pagamento": Database["public"]['Enums']["forma_pagamento"],"p_socio_id"?: string,"p_tipo": Database["public"]['Enums']["tipo_lancamento"],"p_ump": string,"p_valor_centavos": number }; Returns: {
              "ano": number,
"categoria_id": string,
"cobranca_id": string | null,
"codigo": string,
"criado_em": string,
"criado_por": string | null,
"data": string,
"descricao": string,
"estorno_de": string | null,
"forma_pagamento": Database["public"]['Enums']["forma_pagamento"],
"id": string,
"numero": number,
"socio_id": string | null,
"tipo": Database["public"]['Enums']["tipo_lancamento"],
"ump_id": string,
"valor_centavos": number
            }
                          SetofOptions: {
        from: "*"
        to: "lancamentos"
        isOneToOne: true
        isSetofReturn: false
      } },
"registrar_repasse":
{ Args: { "p_data": string,"p_forma_pagamento": Database["public"]['Enums']["forma_pagamento"],"p_repasse_id": string }; Returns: {
              "ano": number,
"categoria_id": string,
"cobranca_id": string | null,
"codigo": string,
"criado_em": string,
"criado_por": string | null,
"data": string,
"descricao": string,
"estorno_de": string | null,
"forma_pagamento": Database["public"]['Enums']["forma_pagamento"],
"id": string,
"numero": number,
"socio_id": string | null,
"tipo": Database["public"]['Enums']["tipo_lancamento"],
"ump_id": string,
"valor_centavos": number
            }
                          SetofOptions: {
        from: "*"
        to: "lancamentos"
        isOneToOne: true
        isSetofReturn: false
      } },
"reservar_emails":
{ Args: { "p_limite"?: number }; Returns: {
              "dados": Json,"destinatario": string,"id": string,"modelo": Database["public"]['Enums']["modelo_email"],"tentativas": number
            }[]
                           },
"responder_envio":
{ Args: { "p_envio_id": string,"p_observacao"?: string,"p_status": Database["public"]['Enums']["status_envio"] }; Returns: {
              "ano": number | null,
"criado_em": string,
"criado_por": string | null,
"id": string,
"mime": string,
"observacao": string | null,
"path": string,
"reenvio_de": string | null,
"respondido_em": string | null,
"respondido_por": string | null,
"status": Database["public"]['Enums']["status_envio"],
"tamanho_bytes": number,
"tipo": Database["public"]['Enums']["tipo_envio"],
"titulo": string,
"ump_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "envios"
        isOneToOne: true
        isSetofReturn: false
      } },
"resumo_tesouraria":
{ Args: { "p_ano": number,"p_ump": string }; Returns: {
              "entradas_centavos": number,"fechado": boolean,"lancamentos": number,"saidas_centavos": number,"saldo_centavos": number,"saldo_inicial_centavos": number
            }[]
                           },
"totais_socios":
{ Args: Record<PropertyKey, never>; Returns: {
              "ativos": number,"cooperadores": number,"ump_id": string,"ump_nome": string,"ump_status": Database["public"]['Enums']["status_ump"]
            }[]
                           },
"totais_tesouraria":
{ Args: { "p_ano": number }; Returns: {
              "aberto": boolean,"fechado": boolean,"saldo_centavos": number,"ump_id": string,"ump_nome": string
            }[]
                           }
          }
          Enums: {
            "categoria_socio": "ativo"|"cooperador","forma_pagamento": "dinheiro"|"pix"|"transferencia"|"cartao"|"outro","modalidade_contribuicao": "mensal"|"anual","modelo_email": "usuario_pendente"|"usuario_alocado"|"usuario_recusado"|"envio_novo"|"envio_respondido"|"repasse_registrado"|"repasse_confirmado"|"per_capita_prazo","papel": "admin_federacao"|"tesoureiro_federacao"|"mesa_federacao"|"presidente_ump"|"vice_presidente_ump"|"secretario_ump"|"segundo_secretario_ump"|"tesoureiro_ump"|"socio","situacao_socio": "arrolado"|"desligado","status_cobranca": "pendente"|"paga"|"isenta","status_email": "pendente"|"enviando"|"enviado"|"falhou","status_envio": "enviado"|"recebido"|"devolvido","status_perfil": "pendente"|"ativo"|"bloqueado","status_repasse": "pendente"|"registrado"|"confirmado","status_ump": "ativa"|"desativada","tipo_documento": "arquivo"|"link","tipo_envio": "relatorio_anual"|"estatistica"|"oficio"|"outro","tipo_lancamento": "entrada"|"saida","visibilidade_programacao": "publica"|"interna"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "categoria_socio": ["ativo", "cooperador"],"forma_pagamento": ["dinheiro", "pix", "transferencia", "cartao", "outro"],"modalidade_contribuicao": ["mensal", "anual"],"modelo_email": ["usuario_pendente", "usuario_alocado", "usuario_recusado", "envio_novo", "envio_respondido", "repasse_registrado", "repasse_confirmado", "per_capita_prazo"],"papel": ["admin_federacao", "tesoureiro_federacao", "mesa_federacao", "presidente_ump", "vice_presidente_ump", "secretario_ump", "segundo_secretario_ump", "tesoureiro_ump", "socio"],"situacao_socio": ["arrolado", "desligado"],"status_cobranca": ["pendente", "paga", "isenta"],"status_email": ["pendente", "enviando", "enviado", "falhou"],"status_envio": ["enviado", "recebido", "devolvido"],"status_perfil": ["pendente", "ativo", "bloqueado"],"status_repasse": ["pendente", "registrado", "confirmado"],"status_ump": ["ativa", "desativada"],"tipo_documento": ["arquivo", "link"],"tipo_envio": ["relatorio_anual", "estatistica", "oficio", "outro"],"tipo_lancamento": ["entrada", "saida"],"visibilidade_programacao": ["publica", "interna"]
          }
        }
} as const
