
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
            "aceitar_termo":
{ Args: { "p_versao": string }; Returns: undefined
                           },
"alocar_usuario":
{ Args: { "p_fim"?: string,"p_inicio"?: string,"p_papel": Database["public"]['Enums']["papel"],"p_perfil": string,"p_ump"?: string }; Returns: string
                           },
"definir_admin_inicial":
{ Args: { "p_email": string }; Returns: string
                           },
"encerrar_vinculo":
{ Args: { "p_vinculo": string }; Returns: undefined
                           },
"recusar_usuario":
{ Args: { "p_perfil": string }; Returns: undefined
                           },
"totais_socios":
{ Args: Record<PropertyKey, never>; Returns: {
              "ativos": number,"cooperadores": number,"ump_id": string,"ump_nome": string,"ump_status": Database["public"]['Enums']["status_ump"]
            }[]
                           }
          }
          Enums: {
            "categoria_socio": "ativo"|"cooperador","papel": "admin_federacao"|"tesoureiro_federacao"|"mesa_federacao"|"presidente_ump"|"secretario_ump"|"tesoureiro_ump"|"socio","situacao_socio": "arrolado"|"desligado","status_perfil": "pendente"|"ativo"|"bloqueado","status_ump": "ativa"|"desativada"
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
            "categoria_socio": ["ativo", "cooperador"],"papel": ["admin_federacao", "tesoureiro_federacao", "mesa_federacao", "presidente_ump", "secretario_ump", "tesoureiro_ump", "socio"],"situacao_socio": ["arrolado", "desligado"],"status_perfil": ["pendente", "ativo", "bloqueado"],"status_ump": ["ativa", "desativada"]
          }
        }
} as const
