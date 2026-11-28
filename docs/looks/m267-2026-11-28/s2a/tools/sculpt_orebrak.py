import os, sys
os.environ["DINO_FORM"] = "orebrak"
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sculpt_dinoq import *
import sculpt_dinoq as _D
if __name__ == "__main__":
    import runpy; sys.argv[0] = _D.__file__; runpy.run_path(_D.__file__, run_name="__main__")
