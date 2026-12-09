import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../packages/py-fidel-tools")))

import fidel_tools as fidel

nlp = fidel.Pipeline(fidel.get_amharic_pack())

# /install Python quickstart
assert nlp.normalize("ሐኪም ኀይሉ ሰላምምምም") == "ሀኪም ሀይሉ ሰላም"
assert nlp.stem("ልጆቻቸውን") == "ልጅ"

# README quickstart assertions
assert nlp.normalize("ሐኪም ኀይሉ በልቷልልል!") == "ሀኪም ሀይሉ በልቷል!"
assert nlp.remove_stopwords("ያወጣውን የተጨማሪ እሴት") == "ያወጣውን የተጨማሪ እሴት"
assert nlp.convert_numbers("፩፼፼") == "100000000"

print("✓ Python quickstart snippets verified.")
