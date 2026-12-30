import importlib.util
import sys
import types
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
try:
    import yaml  # noqa: F401
except ModuleNotFoundError:
    # montar_sql não precisa do parser; permite rodar estes testes sem instalar PyYAML.
    yaml_stub = types.ModuleType("yaml")
    yaml_stub.safe_load = lambda _stream: None
    sys.modules["yaml"] = yaml_stub

spec = importlib.util.spec_from_file_location("publicar", ROOT / "scripts" / "publicar.py")
publicar = importlib.util.module_from_spec(spec)
spec.loader.exec_module(publicar)


def caso_base(**extra):
    dados = {
        "codigo": "MC-0009",
        "titulo": "Caso de teste",
        "categoria": "Infraestrutura",
        "bairro": "Centro",
        "latitude": -2.5206,
        "longitude": -45.0821,
        "status": "nao",
        "data_relato": "2026-11-28",
        "eventos": [{"data": "2026-11-28", "tipo": "reportado"}],
        "acoes": [{
            "titulo": "Ação teste",
            "tipo": "Manutenção",
            "status": "anunciada",
            "data": "2026-11-29",
            "fato": "Descrição de teste",
            "fonte_nome": "Fonte teste",
            "fonte_url": "https://example.org/fonte",
        }],
        "opinioes": [{
            "texto": "Opinião de teste",
            "data": "2026-11-30",
            "fonte_url": "https://example.org/opiniao",
            "acao_titulo": "Ação teste",
        }],
    }
    dados.update(extra)
    return dados


class PublicacaoTests(unittest.TestCase):
    def test_caso_sem_flag_e_filhos_comecam_ocultos(self):
        sql = publicar.montar_sql(caso_base(), [("problemas/MC-0009/antes.jpg", {"tipo": "antes"})])
        self.assertIn("'2026-11-28', NULL, 0, 0)", sql)
        self.assertIn("'antes', NULL, 0);", sql)
        self.assertIn("'reportado', '', NULL, NULL, NULL, 0);", sql)
        self.assertIn("'Ação teste', 'municipal', 'Manutenção', 'anunciada', '2026-11-29', 'Descrição de teste', 'Fonte teste', 'https://example.org/fonte', NULL, NULL, (SELECT id FROM mapa_problemas WHERE codigo = 'MC-0009'), 0);", sql)
        self.assertIn("'Opinião de teste', '2026-11-30', 'https://example.org/opiniao', (SELECT id FROM mapa_acoes", sql)
        self.assertIn("'MC-0009'), 0);", sql)

    def test_publicacao_explicita_do_caso_e_herdada_pelos_filhos(self):
        sql = publicar.montar_sql(caso_base(publicado=1), [])
        self.assertIn("'2026-11-28', NULL, 0, 1)", sql)
        self.assertIn("'reportado', '', NULL, NULL, NULL, 1);", sql)
        self.assertIn("'Ação teste', 'municipal', 'Manutenção', 'anunciada', '2026-11-29', 'Descrição de teste', 'Fonte teste', 'https://example.org/fonte', NULL, NULL, (SELECT id FROM mapa_problemas WHERE codigo = 'MC-0009'), 1);", sql)
        self.assertIn("'Opinião de teste', '2026-11-30', 'https://example.org/opiniao'", sql)
        self.assertIn("'MC-0009'), 1);", sql)

    def test_flag_individual_pode_manter_filho_em_rascunho(self):
        dados = caso_base(publicado=1)
        dados["acoes"][0]["publicado"] = 0
        sql = publicar.montar_sql(dados, [])
        self.assertIn("'Ação teste', 'municipal', 'Manutenção', 'anunciada', '2026-11-29', 'Descrição de teste', 'Fonte teste', 'https://example.org/fonte', NULL, NULL, (SELECT id FROM mapa_problemas WHERE codigo = 'MC-0009'), 0);", sql)

    def test_flag_invalida_e_rejeitada(self):
        with self.assertRaises(SystemExit):
            publicar.publicacao_flag({"publicado": "1"})


if __name__ == "__main__":
    unittest.main()
