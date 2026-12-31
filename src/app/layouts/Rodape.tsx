import { Link } from 'react-router'

import { Logo } from '../../components/Logo'
import { useConfigSite } from '../../features/publico/site'
import { menuPublico } from '../navegacao'

const ano = new Date().getFullYear()
const link = 'text-branco/80 no-underline transition-colors hover:text-branco hover:underline'

export function Rodape() {
  const { data } = useConfigSite()
  return (
    <footer className="bg-noite text-branco/80">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 md:grid-cols-[2fr_2fr_1.5fr]">
        <div>
          <Logo variante="horizontal" sobreEscuro className="h-16" />
          <p className="mt-4 max-w-xs text-sm">Federação das Uniões de Mocidade Presbiteriana da Paraíba.</p>
        </div>
        <nav aria-label="Rodapé" className="font-sistema">
          <ul className="grid grid-cols-2 gap-3 text-sm">
            {menuPublico.map((item) => (
              <li key={item.para}>
                <Link to={item.para} viewTransition className={link}>
                  {item.rotulo}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <ul className="space-y-3 text-sm break-words">
          {data?.email_contato && (
            <li>
              <a href={`mailto:${data.email_contato}`} className={link}>{data.email_contato}</a>
            </li>
          )}
          {data?.instagram && (
            <li>
              <a href={`https://instagram.com/${data.instagram}`} target="_blank" rel="noopener noreferrer" className={link}>
                Instagram: @{data.instagram}
              </a>
            </li>
          )}
        </ul>
      </div>
      <div className="border-t border-branco/10 py-5 text-center text-xs">© {ano} Federação Paraíba de Mocidades</div>
    </footer>
  )
}
