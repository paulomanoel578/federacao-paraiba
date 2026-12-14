import { Link } from 'react-router'

import { Logo } from '../../components/Logo'
import { menuPublico } from '../navegacao'

const ano = new Date().getFullYear()

export function Rodape() {
  return (
    <footer className="bg-noite text-branco/80">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-2">
        <div>
          <Logo variante="horizontal" sobreEscuro className="h-16" />
          <p className="mt-4 max-w-sm text-sm">
            União de Mocidade Presbiteriana: federação das UMPs da Paraíba.
          </p>
        </div>
        <nav aria-label="Rodapé" className="font-sistema">
          <ul className="grid grid-cols-2 gap-2 text-sm">
            {menuPublico.map((item) => (
              <li key={item.para}>
                <Link to={item.para} className="text-branco/80 no-underline hover:text-branco hover:underline">
                  {item.rotulo}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="border-t border-branco/10 py-4 text-center text-xs">
        © {ano} Federação Paraíba de Mocidades
      </div>
    </footer>
  )
}
